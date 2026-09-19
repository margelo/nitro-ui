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

namespace margelo::nitro {


class JSCallback final {
  friend JSIConverter<JSCallback>;
public:
  static JSCallback makeJS(jsi::Runtime& runtime, BorrowingReference<jsi::Function>&& function) {
    return JSCallback(runtime, std::move(function));
  }
  static JSCallback makeNative(std::function<void()>&& function) {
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
  JSCallback(std::function<void()>&& function) {
    _impl = std::make_shared<NativeImpl>(std::move(function));
  }
  
public:
  [[nodiscard]] void callSync() const {
    return _impl->callSync();
  }
  [[nodiscard]] std::shared_ptr<Promise<void>> callAsync() const {
    return _impl->callAsync();
  }
  void callAsyncAndForget() const {
    return _impl->callAsyncAndForget();
  }
  
public:
  // TODO: Implement operator(), `Promise<void>` becomes callAsyncAndForget(), `Promise<T>` becomes callAsync().
  
  
private:
  class Impl;
  std::shared_ptr<Impl> _impl;
  
  
private:
  class Impl {
  public:
    virtual void callSync() = 0;
    virtual std::shared_ptr<Promise<void>> callAsync() = 0;
    virtual void callAsyncAndForget() = 0;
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
    
    
    void callSync() override {
#ifdef NITRO_DEBUG
      if (_hasEscaped) [[unlikely]] {
        auto dispatcher = getDispatcher();
        assert(dispatcher->isOnDispatcher() && "callSync() must run on the JS runtime's Dispatcher");
      }
#endif
      MicrotaskScope scope(_runtime, _hasEscaped);
      _function->call(_runtime, jsi::Value::undefined());
    }
    
    std::shared_ptr<Promise<void>> callAsync() override {
      auto dispatcher = getDispatcher();
      auto promise = Promise<void>::create();
      jsi::Runtime& runtime = _runtime;
      dispatcher->runAsync([&runtime, promise, hasEscaped = _hasEscaped, function = _function]() {
        if (function == nullptr) {
          // JS Runtime has probably been destroyed because our function is now null.
          // Warning: `runtime` might also be null here!
          std::string typeName = TypeInfo::getFriendlyTypename<JSCallback>(true);
          std::runtime_error error("Cannot call " + typeName + " - the underlying `jsi::Function`/`jsi::Runtime` has already been deleted!");
          promise->reject(std::make_exception_ptr(error));
          return;
        }
        MicrotaskScope scope(runtime, hasEscaped);
        try {
          auto result = function->call(runtime, jsi::Value::undefined());
          promise->resolve();
        } catch (const std::exception& exception) {
          promise->reject(std::make_exception_ptr(exception));
        }
      });
      return promise;
    }
    
    void callAsyncAndForget() override {
      auto dispatcher = getDispatcher();
      jsi::Runtime& runtime = _runtime;
      dispatcher->runAsync([&runtime, hasEscaped = _hasEscaped, function = _function]() {
        if (function == nullptr) {
          // JS Runtime has probably been destroyed because our function is now null.
          // Warning: `runtime` might also be null here!
          std::string typeName = TypeInfo::getFriendlyTypename<JSCallback>(true);
          Logger::log(LogLevel::Error, "AsyncJSCallback", "Failed to call %s - the Dispatcher has already been destroyed!", typeName.c_str());
          return;
        }
        MicrotaskScope scope(runtime, hasEscaped);
        try {
          function->call(runtime, jsi::Value::undefined());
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
        throw std::runtime_error("The JS Runtime's Dispatcher has already been destroyed!");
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
    NativeImpl(std::function<void()>&& function): _function(std::move(function)) { }
    NativeImpl(const NativeImpl&) = delete;
    NativeImpl(NativeImpl&&) = delete;
    ~NativeImpl() = default;
    
  public:
    void callSync() override {
      return _function();
    }
    std::shared_ptr<Promise<void>> callAsync() override {
      /* auto result = */ _function();
      return Promise<void>::resolved();
    }
    void callAsyncAndForget() override {
      _function();
    }
    
  private:
    std::function<void()> _function;
  };
};







// -------- SyncJSCallback --------

template <typename Signature>
class SyncJSCallback;

template <typename R, typename... Args>
class SyncJSCallback<R(Args...)> final {
public:
  SyncJSCallback(jsi::Runtime& runtime, BorrowingReference<jsi::Function>&& function, bool drainMicrotasksAfterCall) :
    _runtime(runtime), _function(std::move(function)), _drainMicrotasksAfterCall(drainMicrotasksAfterCall) {}
  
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

public:
  /**
   * Calls this `SyncJSCallback` synchronously, and
   * returns its result (`R`).
   * The callee is responsible for ensuring that the
   * underlying `jsi::Function` can actually be called from this Thread.
   * In Debug, sanity checks are made to ensure the `jsi::Function` is still alive.
   */
  R call(Args... args) const {
    if (!_function) [[unlikely]] {
      std::string typeName = TypeInfo::getFriendlyTypename<SyncJSCallback<R(Args...)>>(true);
      throw std::runtime_error("Cannot call " + typeName + " - the underlying `jsi::Function` has already been deleted!");
    }
    
    // Drains microtasks after SyncJSCallback finished, if requested
    // TODO: i currently hardcoeded to always drain, we need to fix this so this only happens for when
    //       a callback (sync or async, doesn't matter) has escaped (was copied)
    MicrotaskScope scope(_runtime, true);

    // Actually call JS function
    jsi::Value result = _function->call(_runtime, JSIConverter<std::decay_t<Args>>::toJSI(_runtime, std::forward<Args>(args))...);
    if constexpr (std::is_void_v<R>) {
      // It's returning void. No result
      return;
    } else {
      // It's returning a type `R`, convert it
      return JSIConverter<R>::fromJSI(_runtime, result);
    }
  }
  
public:
  inline R operator()(Args... args) const {
    return call(args...);
  }

private:
  jsi::Runtime& _runtime;
  BorrowingReference<jsi::Function> _function;
  bool _drainMicrotasksAfterCall;
};

// -------- AsyncJSCallback --------

template <typename Signature>
class AsyncJSCallback;

template <typename R, typename... Args>
class AsyncJSCallback<R(Args...)> final {
public:
  AsyncJSCallback(SyncJSCallback<R(Args...)>&& callback, const std::weak_ptr<Dispatcher>& dispatcher)
      : _callback(std::move(callback)), _dispatcher(dispatcher) {}

public:
  /**
   * Calls this `AsyncJSCallback` asynchronously, and returns a Promise that
   * can be awaited to receive the returned result (`R`) from JS.
   * This can be called from any Thread.
   * If the Runtime is no longer alive, this method throws.
   */
  [[nodiscard]]
  std::shared_ptr<Promise<R>> call(Args... args) const {
    std::shared_ptr<Dispatcher> dispatcher = _dispatcher.lock();
    if (dispatcher == nullptr) [[unlikely]] {
      std::string typeName = TypeInfo::getFriendlyTypename<AsyncJSCallback<R(Args...)>>(true);
      throw std::runtime_error("Failed to call " + typeName + " - the Dispatcher has already been destroyed!");
    }
    return dispatcher->runAsyncAwaitable<R>([callback = _callback, ... args = std::forward<Args>(args)]() mutable {
      // Call actual JS callback, synchronously now.
      return callback.call(std::forward<Args>(args)...);
    });
  }
  /**
   * Calls this `AsyncJSCallback` asynchronously, and ignore
   * any results or completions.
   * This can be called from any Thread.
   * If the Runtime is no longer alive, this method ignores the function call.
   */
  void callAndForget(Args... args) const {
    std::shared_ptr<Dispatcher> dispatcher = _dispatcher.lock();
    if (dispatcher == nullptr) [[unlikely]] {
      std::string typeName = TypeInfo::getFriendlyTypename<AsyncJSCallback<R(Args...)>>(true);
      Logger::log(LogLevel::Error, "AsyncJSCallback", "Failed to call %s - the Dispatcher has already been destroyed!", typeName.c_str());
      return;
    }
    dispatcher->runAsync([callback = _callback, ... args = std::forward<Args>(args)]() mutable {
      // Call actual JS callback, synchronously now.
      return callback.call(std::forward<Args>(args)...);
    });
  }

public:
  inline auto operator()(Args... args) const {
    if constexpr (std::is_void_v<R>) {
      return callAndForget(args...);
    } else {
      return call(args...);
    }
  }

private:
  SyncJSCallback<R(Args...)> _callback;
  std::weak_ptr<Dispatcher> _dispatcher;
};

} // namespace margelo::nitro
