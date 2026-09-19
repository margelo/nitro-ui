//
//  JSCallback.hpp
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
#include <NitroModulesCxx/JSIConverter.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>
#include <NitroModulesCxx/Promise.hpp>
#include <functional>
#include <jsi/jsi.h>
#include <type_traits>

namespace margelo::nitro {

template <typename Signature>
class JSCallback;

template <typename R, typename... Args>
class JSCallback<R(Args...)> final {
  friend JSIConverter<JSCallback>;
public:
  static JSCallback make(jsi::Runtime& runtime, BorrowingReference<jsi::Function>&& function) {
    return JSCallback(runtime, std::move(function));
  }
  static JSCallback make(std::function<R(Args...)>&& function) {
    return JSCallback(std::move(function));
  }
public:
  JSCallback(const JSCallback& other): _impl(other._impl) {
    _impl->escape();
  }
  JSCallback(JSCallback&& other): _impl(std::move(other._impl)) {
    _impl->escape();
  }
  ~JSCallback() = default;
private:
  JSCallback(jsi::Runtime& runtime, BorrowingReference<jsi::Function>&& function) {
    _impl = std::make_shared<JSImpl>(runtime, std::move(function));
  }
  JSCallback(std::function<R(Args...)>&& function) {
    _impl = std::make_shared<NativeImpl>(std::move(function));
  }

public:
  [[nodiscard]] R callSync(Args... args) const {
    return _impl->callSync(std::forward<Args>(args)...);
  }
  [[nodiscard]] std::shared_ptr<Promise<R>> callAsync(Args... args) const {
    return _impl->callAsync(std::forward<Args>(args)...);
  }
  void callAsyncAndForget(Args... args) const {
    return _impl->callAsyncAndForget(std::forward<Args>(args)...);
  }

public:
  // TODO: Implement operator(), `Promise<void>` becomes callAsyncAndForget(), `Promise<T>` becomes callAsync().


private:
  class Impl;
  std::shared_ptr<Impl> _impl;


private:
  class Impl {
  public:
    virtual R callSync(Args... args) = 0;
    virtual std::shared_ptr<Promise<R>> callAsync(Args... args) = 0;
    virtual void callAsyncAndForget(Args... args) = 0;
    virtual void escape() {
      // does nothing by default
    }
  };
  /**
   * A callback from JS
   */
  class JSImpl final: public Impl {
    friend JSIConverter<JSCallback>;
  public:
    JSImpl(jsi::Runtime& runtime, BorrowingReference<jsi::Function>&& function):
      _runtime(runtime), _function(std::move(function)), _hasEscaped(false) {
    }
    JSImpl(const JSImpl&) = delete;
    JSImpl(JSImpl&&) = delete;
    ~JSImpl() = default;

  private:
    struct MicrotaskScope {
      MicrotaskScope(jsi::Runtime& runtime, bool drainMicrotasksAfterCall):
        _runtime(runtime), _drainMicrotasksAfterCall(drainMicrotasksAfterCall) { }
      MicrotaskScope(const MicrotaskScope&) = delete;
      MicrotaskScope(MicrotaskScope&&) = delete;
      ~MicrotaskScope() {
        if (_drainMicrotasksAfterCall) {
          _runtime.drainMicrotasks();
        }
      }
    private:
      jsi::Runtime& _runtime;
      bool _drainMicrotasksAfterCall;
    };


    R callSync(Args... args) override {
#ifdef NITRO_DEBUG
      if (_hasEscaped) [[unlikely]] {
        auto dispatcher = getDispatcher();
        assert(dispatcher->isOnDispatcher() && "callSync() must run on the JS runtime's Dispatcher");
      }
#endif
      if (_function == nullptr) [[unlikely]] {
        // JS Runtime has probably been destroyed because our function is now null.
        // Warning: `runtime` might also be null here!
        std::string typeName = TypeInfo::getFriendlyTypename<JSCallback>(true);
        throw std::runtime_error("Cannot call " + typeName + " - the underlying `jsi::Function`/`jsi::Runtime` has already been deleted!");
      }
      MicrotaskScope scope(_runtime, _hasEscaped);
      if constexpr (std::is_void_v<R>) {
        _function->call(_runtime, JSIConverter<std::decay_t<Args>>::toJSI(_runtime, std::forward<Args>(args))...);
      } else {
        jsi::Value result = _function->call(_runtime, JSIConverter<std::decay_t<Args>>::toJSI(_runtime, std::forward<Args>(args))...);
        return JSIConverter<R>::fromJSI(_runtime, result);
      }
    }

    std::shared_ptr<Promise<R>> callAsync(Args... args) override {
      std::shared_ptr<Dispatcher> dispatcher = getDispatcher();
      JSCallback<R(Args...)> self = *this;
      return dispatcher->runAsyncAwaitable([self, ...args = std::move(args)]() {
        return self.callSync(std::forward<Args>(args)...);
      });
    }

    void callAsyncAndForget(Args... args) override {
      std::shared_ptr<Dispatcher> dispatcher = getDispatcher();
      jsi::Runtime& runtime = _runtime;
      dispatcher->runAsync([&runtime, hasEscaped = _hasEscaped, function = _function, ...args = std::move(args)]() {
        if (function == nullptr) {
          // JS Runtime has probably been destroyed because our function is now null.
          // Warning: `runtime` might also be null here!
          std::string typeName = TypeInfo::getFriendlyTypename<JSCallback>(true);
          Logger::log(LogLevel::Error, "JSCallback", "Failed to call %s - the Dispatcher has already been destroyed!", typeName.c_str());
          return;
        }
        MicrotaskScope scope(runtime, true);
        try {
          function->call(runtime, JSIConverter<std::decay_t<Args>>::toJSI(runtime, std::forward<Args>(args))...);
        } catch (...) {
          // ignore errors
        }
      });
    }

    void escape() override {
      if (_hasEscaped) {
        // We are already escaped
        return;
      }
      // Capture the Dispatcher to jump back to our JS Runtime.
      // `escape()` has to be called on the JS Runtime otherwise this fails.
      _hasEscaped = true;
      _dispatcher = Dispatcher::getRuntimeGlobalDispatcher(_runtime);
    }

  private:
    std::shared_ptr<Dispatcher> getDispatcher() const {
      auto dispatcher = _dispatcher.lock();
      if (!dispatcher) [[unlikely]] {
        std::string typeName = TypeInfo::getFriendlyTypename<JSCallback>(true);
        throw std::runtime_error("Cannot call " + typeName + " - the JS Runtime's Dispatcher has already been destroyed!");
      }
      return dispatcher;
    }

  private:
    jsi::Runtime& _runtime;
    BorrowingReference<jsi::Function> _function;
    std::weak_ptr<Dispatcher> _dispatcher;
    bool _hasEscaped;
  };
  /**
   * A native callback (`std::function`)
   */
  class NativeImpl final: public Impl {
    friend JSIConverter<JSCallback>;
  public:
    NativeImpl(std::function<R(Args...)>&& function): _function(std::move(function)) { }
    NativeImpl(const NativeImpl&) = delete;
    NativeImpl(NativeImpl&&) = delete;
    ~NativeImpl() = default;

  public:
    R callSync(Args... args) override {
      return _function(std::forward<Args>(args)...);
    }
    std::shared_ptr<Promise<R>> callAsync(Args... args) override {
      try {
        if constexpr (std::is_void_v<R>) {
          _function(std::forward<Args>(args)...);
          return Promise<void>::resolved();
        } else {
          R result = _function(std::forward<Args>(args)...);
          return Promise<R>::resolved(std::move(result));
        }
      } catch (...) {
        return Promise<R>::rejected(std::current_exception());
      }
    }
    void callAsyncAndForget(Args... args) override {
      _function(std::forward<Args>(args)...);
    }

  private:
    std::function<R(Args...)> _function;
  };
};

} // namespace margelo::nitro
