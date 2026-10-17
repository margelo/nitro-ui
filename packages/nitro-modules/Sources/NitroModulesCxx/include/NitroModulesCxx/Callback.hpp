//
//  Callback.hpp
//  Nitro
//
//  Created by Marc Rousavy on 23.02.25.
//

#pragma once

#include <NitroModulesCxx/BorrowingReference.hpp>
#include <NitroModulesCxx/Dispatcher.hpp>
#include <NitroModulesCxx/ErrorContext.hpp>
#include <NitroModulesCxx/GlobalErrorHandler.hpp>
#include <NitroModulesCxx/JSIConverter.hpp>
#include <NitroModulesCxx/JSIException.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/NitroLogger.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>
#include <NitroModulesCxx/Promise.hpp>
#include <array>
#include <cassert>
#include <exception>
#include <functional>
#include <jsi/jsi.h>
#include <memory>
#include <stdexcept>
#include <string>
#include <type_traits>
#include <utility>
#include <variant>

namespace margelo::nitro {

template <typename Signature>
class Callback;

namespace detail {

  template <typename R, typename... Args>
  R callJSCallback(jsi::Runtime& runtime, const jsi::Function& function, Args&&... args) {
    try {
      // Converting an Error argument must see the caller's context, before we enter JS.
      const std::array<jsi::Value, sizeof...(Args)> arguments = {
          JSIConverter<std::decay_t<Args>>::toJSI(runtime, std::forward<Args>(args))...};
      JavaScriptCallScope context(runtime);
      try {
        if constexpr (std::is_void_v<R>) {
          function.call(runtime, arguments.data(), arguments.size());
        } else {
          jsi::Value result = function.call(runtime, arguments.data(), arguments.size());
          return JSIConverter<R>::fromJSI(runtime, result);
        }
      } catch (const jsi::JSError&) {
        // Capture while the JS/native boundary is still active.
        std::rethrow_exception(captureJSIException(runtime, std::current_exception()));
      }
    } catch (const jsi::JSError&) {
      // Argument conversion can throw before the JS/native boundary is entered.
      std::rethrow_exception(captureJSIException(runtime, std::current_exception()));
    }
  }

} // namespace detail

/**
 * Drains the Runtime's microtask queue when it goes out of scope.
 *
 * This also runs while unwinding from a throwing JS call, so errors thrown by
 * microtasks are reported to the `GlobalErrorHandler` instead of propagated.
 */
struct MicrotaskScope {
  MicrotaskScope(jsi::Runtime& runtime): _runtime(runtime) { }
  MicrotaskScope(const MicrotaskScope&) = delete;
  MicrotaskScope(MicrotaskScope&&) = delete;
  ~MicrotaskScope() noexcept {
    // Hermes stops draining at the first throwing microtask, so drain again for the remaining ones.
    // The bound guards against microtasks that keep enqueueing throwing microtasks, like React Native does.
    constexpr int maxDrainAttempts = 255;
    for (int attempt = 0; attempt < maxDrainAttempts; attempt++) {
      try {
        if (_runtime.drainMicrotasks()) {
          return;
        }
      } catch (...) {
        GlobalErrorHandler::reportError(ErrorSource::Microtask, captureJSIException(_runtime, std::current_exception()));
      }
    }
    // The remaining microtasks stay queued until the next drain.
    std::string message = "Stopped draining microtasks after " + std::to_string(maxDrainAttempts) + " attempts!";
    GlobalErrorHandler::reportError(ErrorSource::Microtask, std::make_exception_ptr(std::runtime_error(message)));
  }
private:
  jsi::Runtime& _runtime;
};

/**
 * A Callback to either JS (`jsi::Function`) or native (`std::function`).
 *
 * Unlike `InlineCallback`, `Callback` is escapable, meaning it can be called
 * "later", e.g. stored as a class member and invoked at a later point in time.
 *
 * `Callback` can be invoked sync (which has to be called on the JS Runtime
 * context/Thread) or async (which returns a `Promise<T>` and uses the `Dispatcher`)
 */
template <typename R, typename... Args>
class Callback<R(Args...)> final {
  friend JSIConverter<Callback>;
  template <typename, typename>
  friend struct SwiftCallbackConverter;

  struct JSCallback;
  using NativeCallback = std::function<R(Args...)>;
public:
  static Callback make(std::function<R(Args...)> function) {
    return Callback(std::move(function));
  }
  static Callback make(jsi::Runtime& runtime,
                       BorrowingReference<jsi::Function>&& function,
                       const std::shared_ptr<Dispatcher>& dispatcher) {
    return Callback(JSCallback(runtime, std::move(function), dispatcher));
  }
public:
  Callback(const Callback& other) = default;
  Callback(Callback&& other) = default;
  Callback& operator=(const Callback& other) = default;
  Callback& operator=(Callback&& other) = default;
  ~Callback() = default;
private:
  Callback(std::function<R(Args...)>&& function): _impl(std::move(function)) { }
  Callback(JSCallback&& callback): _impl(std::move(callback)) { }

public:
  using DefaultAsyncCallReturnT = std::conditional_t<std::is_void_v<R>, void, Promise<R>>;
  DefaultAsyncCallReturnT operator()(Args... args) const SWIFT_PRIVATE {
    if constexpr (std::is_void_v<R>) {
      callAndForget(std::forward<Args>(args)...);
    } else {
      return callAsync(std::forward<Args>(args)...);
    }
  }

public:
  [[nodiscard]] R callSync(Args... args) const SWIFT_PRIVATE {
    if (auto* nativeCallback = std::get_if<NativeCallback>(&_impl)) {
      // It holds a native Callback (`std::function`)
      return (*nativeCallback)(std::forward<Args>(args)...);
    } else {
      // It holds a JS Callback (`jsi::Function`)
      const auto& jsCallback = std::get<JSCallback>(_impl);
      return jsCallback.callSync(std::forward<Args>(args)...);
    }
  }

  [[nodiscard]] Promise<R> callAsync(Args... args) const SWIFT_PRIVATE {
    if (auto* nativeCallback = std::get_if<NativeCallback>(&_impl)) {
      // It holds a native Callback (`std::function`)
      try {
        if constexpr (std::is_void_v<R>) {
          (*nativeCallback)(std::forward<Args>(args)...);
          return Promise<R>::resolved();
        } else {
          R result = (*nativeCallback)(std::forward<Args>(args)...);
          return Promise<R>::resolved(std::move(result));
        }
      } catch (...) {
        return Promise<R>::rejected(std::current_exception());
      }
    } else {
      // It holds a JS Callback (`jsi::Function`)
      const auto& jsCallback = std::get<JSCallback>(_impl);
      return jsCallback.callAsync(std::forward<Args>(args)...);
    }
  }

  void callAndForget(Args... args) const SWIFT_PRIVATE {
    if (auto* nativeCallback = std::get_if<NativeCallback>(&_impl)) {
      // It holds a native Callback (`std::function`)
      try {
        (*nativeCallback)(std::forward<Args>(args)...);
      } catch (...) {
        GlobalErrorHandler::reportError(ErrorSource::NativeCallback, std::current_exception());
      }
    } else {
      // It holds a JS Callback (`jsi::Function`)
      const auto& jsCallback = std::get<JSCallback>(_impl);
      jsCallback.callAsyncAndForget(std::forward<Args>(args)...);
    }
  }

private:
  struct JSCallback {
    friend JSIConverter<Callback>;
    template <typename, typename>
    friend struct SwiftCallbackConverter;

  public:
    JSCallback(jsi::Runtime& runtime, BorrowingReference<jsi::Function>&& function, const std::weak_ptr<Dispatcher>& dispatcher):
      _runtime(runtime), _function(std::move(function)), _dispatcher(dispatcher) { }

    R callSync(Args&&... args) const {
      std::shared_ptr<Dispatcher> dispatcher = _dispatcher.lock();
      if (!dispatcher) [[unlikely]] {
        // The caller is on the JS Thread and can catch this.
        throw std::runtime_error(getDispatcherDestroyedMessage());
      }
      assert(dispatcher->isOnDispatcher() && "callSync(...) must be called on the JS Runtime's context/Thread!");
      assertFunctionNotNull(_function);

      MicrotaskScope scope(_runtime);
      return detail::callJSCallback<R>(_runtime, *_function, std::forward<Args>(args)...);
    }
    Promise<R> callAsync(Args&&... args) const {
      std::shared_ptr<Dispatcher> dispatcher = _dispatcher.lock();
      if (!dispatcher) [[unlikely]] {
        // Native callers (e.g. Swift) cannot catch a throw here, so reject instead.
        return Promise<R>::rejected(std::make_exception_ptr(std::runtime_error(getDispatcherDestroyedMessage())));
      }
      jsi::Runtime& runtime = _runtime;
      return dispatcher->runAsyncAwaitable([&runtime, function = _function, ...args = std::move(args)]() mutable -> R {
        assertFunctionNotNull(function);

        MicrotaskScope scope(runtime);
        return detail::callJSCallback<R>(runtime, *function, std::forward<Args>(args)...);
      });
    }
    void callAsyncAndForget(Args&&... args) const {
      // Nobody observes the result, and native callers (e.g. Swift) cannot catch a throw,
      // so errors are reported to the `GlobalErrorHandler` like errors of native callbacks.
      // A destroyed Dispatcher means its Runtime is gone too, so there is nothing to report and we only log.
      std::shared_ptr<Dispatcher> dispatcher = _dispatcher.lock();
      if (!dispatcher) [[unlikely]] {
        Logger::log(LogLevel::Error, "Callback", "%s", getDispatcherDestroyedMessage().c_str());
        return;
      }
      jsi::Runtime& runtime = _runtime;
      auto errorContext = ErrorContext::captureAsync();
      dispatcher->runAsync([&runtime, function = _function, errorContext, ... args = std::move(args)]() mutable -> void {
        ErrorContextScope context(errorContext, true);
        try {
          assertFunctionNotNull(function);

          MicrotaskScope scope(runtime);
          detail::callJSCallback<void>(runtime, *function, std::forward<Args>(args)...);
        } catch (...) {
          GlobalErrorHandler::reportError(ErrorSource::JSCallback, captureJSIException(runtime, std::current_exception()));
        }
      });
    }

  private:
    static std::string getDispatcherDestroyedMessage() {
      std::string typeName = TypeInfo::getFriendlyTypename<Callback<R(Args...)>>(true);
      return "Cannot call " + typeName + " - the underlying `Dispatcher` has already been destroyed!";
    }
    static void assertFunctionNotNull(const BorrowingReference<jsi::Function>& function) {
      if (!function) [[unlikely]] {
        std::string typeName = TypeInfo::getFriendlyTypename<Callback<R(Args...)>>(true);
        throw std::runtime_error("Cannot call " + typeName + " - the underlying `jsi::Function`/`jsi::Runtime` has already been destroyed!");
      }
    }
  private:
    // A reference_wrapper keeps the callback assignable, e.g. as the result of a Promise.
    std::reference_wrapper<jsi::Runtime> _runtime;
    BorrowingReference<jsi::Function> _function;
    std::weak_ptr<Dispatcher> _dispatcher;
  };
  std::variant<NativeCallback, JSCallback> _impl;
};

} // namespace margelo::nitro
