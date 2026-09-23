//
//  Callback.hpp
//  Nitro
//
//  Created by Marc Rousavy on 23.02.25.
//

#pragma once

namespace margelo::nitro {
template <typename T, typename Enable>
struct JSIConverter;
} // namespace margelo::nitro

#include <NitroModulesCxx/BorrowingReference.hpp>
#include <NitroModulesCxx/Dispatcher.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/NitroLogger.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>
#include <NitroModulesCxx/Promise.hpp>
#include <atomic>
#include <functional>
#include <jsi/jsi.h>
#include <memory>
#include <type_traits>
#include <utility>
#include <variant>

namespace margelo::nitro {

template <typename Signature>
class InlineCallback;
template <typename Signature>
class Callback;

struct MicrotaskScope {
  MicrotaskScope(jsi::Runtime& runtime): _runtime(runtime) { }
  MicrotaskScope(const MicrotaskScope&) = delete;
  MicrotaskScope(MicrotaskScope&&) = delete;
  ~MicrotaskScope() {
    _runtime.drainMicrotasks();
  }
private:
  jsi::Runtime& _runtime;
};

/**
 * A borrowed/inline Callback to either JS (`jsi::Function`) or native (`std::function`).
 *
 * `InlineCallback` is non-escapable, meaning it can only be called inline within the
 * scope of the calling function.
 */
template <typename R, typename... Args>
class SWIFT_NONCOPYABLE SWIFT_NONESCAPABLE InlineCallback<R(Args...)> final {
  friend JSIConverter<InlineCallback>;
  struct JSCallback;
  using NativeCallback = std::function<R(Args...)>;
public:
  static InlineCallback make(jsi::Runtime& runtime, jsi::Function&& function) {
    return InlineCallback(JSCallback(runtime, std::move(function)));
  }
  static InlineCallback make(std::function<R(Args...)>&& function) {
    return InlineCallback(std::move(function));
  }
public:
  InlineCallback(const InlineCallback&) = delete;
  InlineCallback(InlineCallback&&) {
    // TODO: We should delete the move constructor, but then Swift cannot import this type...
    assert(false && "Callback is non-movable!");
    std::abort();
  }
  ~InlineCallback() = default;
private:
  explicit InlineCallback(NativeCallback&& function): _impl(std::move(function)) {}
  explicit InlineCallback(JSCallback&& callback): _impl(std::move(callback)) {}

public:
  [[nodiscard]] R call(Args... args) const SWIFT_PRIVATE {
    if (auto* nativeCallback = std::get_if<NativeCallback>(&_impl)) {
      // It holds a native Callback (`std::function`)
      return (*nativeCallback)(std::forward<Args>(args)...);
    } else {
      // It holds a JS Callback (`jsi::Function`)
      return std::get<JSCallback>(_impl)(std::forward<Args>(args)...);
    }
  }
  
  // Copy the implementation so this inline callback remains usable.
  // TODO: Think about removing escape() const& in favor of only keeping escape() &&,
  //       or at least renaming it to escapeCopy() for explicitness
  [[nodiscard]] Callback<R(Args...)> escape() const & {
    if (auto* nativeCallback = std::get_if<NativeCallback>(&_impl)) {
      // It holds a native Callback (`std::function`)
      return Callback<R(Args...)>::make(*nativeCallback);
    } else {
      // It holds a JS Callback (`jsi::Function`)
      const auto& jsCallback = std::get<JSCallback>(_impl);
      jsi::Runtime& runtime = jsCallback._runtime;
      BorrowingReference<jsi::Function> function = jsCallback.escapeFunction();
      std::shared_ptr<Dispatcher> dispatcher = Dispatcher::getRuntimeGlobalDispatcher(runtime);
      return Callback<R(Args...)>::make(runtime, std::move(function), dispatcher);
    }
  }

  // Transfer the implementation. This inline callback must not be called afterward.
  [[nodiscard]] Callback<R(Args...)> escape() && {
    if (auto* nativeCallback = std::get_if<NativeCallback>(&_impl)) {
      return Callback<R(Args...)>::make(std::move(*nativeCallback));
    } else {
      auto& jsCallback = std::get<JSCallback>(_impl);
      jsi::Runtime& runtime = jsCallback._runtime;
      BorrowingReference<jsi::Function> function = std::move(jsCallback).escapeFunction();
      std::shared_ptr<Dispatcher> dispatcher = Dispatcher::getRuntimeGlobalDispatcher(runtime);
      return Callback<R(Args...)>::make(runtime, std::move(function), dispatcher);
    }
  }

private:
  struct JSCallback {
    friend InlineCallback;
  public:
    JSCallback(jsi::Runtime& runtime, jsi::Function&& function): _runtime(runtime), _function(std::move(function)) { }
    R operator()(Args&&... args) const {
      if constexpr (std::is_void_v<R>) {
        _function.call(_runtime, JSIConverter<std::decay_t<Args>>::toJSI(_runtime, std::forward<Args>(args))...);
      } else {
        jsi::Value result = _function.call(_runtime, JSIConverter<std::decay_t<Args>>::toJSI(_runtime, std::forward<Args>(args))...);
        return JSIConverter<R>::fromJSI(_runtime, result);
      }
    }
    
    [[nodiscard]]
    BorrowingReference<jsi::Function> escapeFunction() const & {
      jsi::Function copiedFunction = jsi::Value(_runtime, _function).getObject(_runtime).getFunction(_runtime);
      auto cache = JSICache::getOrCreateCache(_runtime);
      return cache.makeShared(std::move(copiedFunction));
    }
    [[nodiscard]]
    BorrowingReference<jsi::Function> escapeFunction() && {
      auto cache = JSICache::getOrCreateCache(_runtime);
      return cache.makeShared(std::move(_function));
    }
  private:
    jsi::Runtime& _runtime;
    jsi::Function _function;
  };
  std::variant<NativeCallback, JSCallback> _impl;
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
  ~Callback() = default;
private:
  Callback(std::function<R(Args...)>&& function): _impl(std::move(function)) { }
  Callback(JSCallback&& callback): _impl(std::move(callback)) { }
  
public:
  using DefaultAsyncCallReturnT = std::conditional_t<std::is_void_v<R>, void, std::shared_ptr<Promise<R>>>;
  DefaultAsyncCallReturnT operator()(Args... args) const {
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
  
  [[nodiscard]] std::shared_ptr<Promise<R>> callAsync(Args... args) const SWIFT_PRIVATE {
    if (auto* nativeCallback = std::get_if<NativeCallback>(&_impl)) {
      // It holds a native Callback (`std::function`)
      if constexpr (std::is_void_v<R>) {
        (*nativeCallback)(std::forward<Args>(args)...);
        return Promise<R>::resolved();
      } else {
        R result = (*nativeCallback)(std::forward<Args>(args)...);
        return Promise<R>::resolved(std::move(result));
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
      (*nativeCallback)(std::forward<Args>(args)...);
    } else {
      // It holds a JS Callback (`jsi::Function`)
      const auto& jsCallback = std::get<JSCallback>(_impl);
      jsCallback.callAsyncAndForget(std::forward<Args>(args)...);
    }
  }
  
private:
  struct JSCallback {
  public:
    JSCallback(jsi::Runtime& runtime, BorrowingReference<jsi::Function>&& function, const std::shared_ptr<Dispatcher>& dispatcher):
      _runtime(runtime), _function(std::move(function)), _dispatcher(dispatcher) { }
    
    R callSync(Args&&... args) const {
      assert(getDispatcher()->isOnDispatcher() && "callSync(...) must be called on the JS Runtime's context/Thread!");
      assertFunctionNotNull(_function);

      MicrotaskScope scope(_runtime);
      if constexpr (std::is_void_v<R>) {
        _function->call(_runtime, JSIConverter<std::decay_t<Args>>::toJSI(_runtime, std::forward<Args>(args))...);
      } else {
        jsi::Value result = _function->call(_runtime, JSIConverter<std::decay_t<Args>>::toJSI(_runtime, std::forward<Args>(args))...);
        return JSIConverter<R>::fromJSI(_runtime, result);
      }
    }
    std::shared_ptr<Promise<R>> callAsync(Args&&... args) const {
      jsi::Runtime& runtime = _runtime;
      return getDispatcher()->runAsyncAwaitable([&runtime, function = _function, ...args = std::move(args)]() mutable -> R {
        assertFunctionNotNull(function);

        MicrotaskScope scope(runtime);
        if constexpr (std::is_void_v<R>) {
          function->call(runtime, JSIConverter<std::decay_t<Args>>::toJSI(runtime, std::forward<Args>(args))...);
        } else {
          jsi::Value result = function->call(runtime, JSIConverter<std::decay_t<Args>>::toJSI(runtime, std::forward<Args>(args))...);
          return JSIConverter<R>::fromJSI(runtime, result);
        }
      });
    }
    void callAsyncAndForget(Args&&... args) const {
      jsi::Runtime& runtime = _runtime;
      return getDispatcher()->runAsync([&runtime, function = _function, ...args = std::move(args)]() mutable -> void {
        assertFunctionNotNull(function);

        MicrotaskScope scope(runtime);
        function->call(runtime, JSIConverter<std::decay_t<Args>>::toJSI(runtime, std::forward<Args>(args))...);
      });
    }
    
  private:
    std::shared_ptr<Dispatcher> getDispatcher() const {
      std::shared_ptr<Dispatcher> dispatcher = _dispatcher.lock();
      if (!dispatcher) [[unlikely]] {
        std::string typeName = TypeInfo::getFriendlyTypename<Callback<R(Args...)>>(true);
        throw std::runtime_error("Cannot call " + typeName + " - the underlying `Dispatcher` has already been destroyed!");
      }
      return dispatcher;
    }
    static void assertFunctionNotNull(const BorrowingReference<jsi::Function>& function) {
      if (!function) [[unlikely]] {
        std::string typeName = TypeInfo::getFriendlyTypename<Callback<R(Args...)>>(true);
        throw std::runtime_error("Cannot call " + typeName + " - the underlying `jsi::Function`/`jsi::Runtime` has already been destroyed!");
      }
    }
  private:
    jsi::Runtime& _runtime;
    BorrowingReference<jsi::Function> _function;
    std::weak_ptr<Dispatcher> _dispatcher;
  };
  std::variant<NativeCallback, JSCallback> _impl;
};

} // namespace margelo::nitro

#include <NitroModulesCxx/JSIConverter.hpp>
