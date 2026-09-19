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

template <typename Signature>
class EscapedSyncCallback;

template <typename Signature>
class Callback;

/**
 * A Callback to either JS (`jsi::Function`) or native (`std::function`).
 *
 * Callback is non-escapable, meaning it can only be called within the scope of the
 * calling function.
 */
template <typename R, typename... Args>
class Callback<R(Args...)> final {
  friend JSIConverter<Callback, void>;
  struct JSCallback;
  using NativeCallback = std::function<R(Args...)>;
public:
  static Callback make(jsi::Runtime& runtime, jsi::Function&& function) {
    return Callback(JSCallback(runtime, std::move(function)));
  }
  static Callback make(std::function<R(Args...)>&& function) {
    return Callback(std::move(function));
  }
public:
  Callback(const Callback& other) = delete;
  Callback(Callback&& other) = delete;
  ~Callback() = default;
private:
  explicit Callback(std::variant<NativeCallback, JSCallback>&& impl): _impl(std::move(impl)) {}

public:
  [[nodiscard]] R call(Args... args) const {
    if (auto* nativeCallback = std::get_if<NativeCallback>(&_impl)) {
      // It holds a native Callback (`std::function`)
      return (*nativeCallback)(std::forward<Args>(args)...);
    }
    // It holds a JS Callback (`jsi::Function`)
    return std::get<JSCallback>(_impl)(std::forward<Args>(args)...);
  }
  
  [[nodiscard]] EscapedSyncCallback<R(Args...)> escapeAsSync() {
    if (auto* nativeCallback = std::get_if<NativeCallback>(&_impl)) {
      // It holds a native Callback (`std::function`)
      return EscapedSyncCallback<R(Args...)>::make(*nativeCallback);
    }
    
    // It holds a JS Callback (`jsi::Function`)
    auto jsCallback = std::get<JSCallback>(_impl);
    jsi::Runtime& runtime = jsCallback->_runtime;
    BorrowingReference<jsi::Function> function = jsCallback->escapeFunction();
    return EscapedSyncCallback<R(Args...)>::make(runtime, std::move(function));
  }

private:
  struct JSCallback {
    friend Callback;
  public:
    JSCallback(jsi::Runtime& runtime, jsi::Function&& function): _runtime(runtime), _function(std::move(function)) { }
    R operator()(Args&&... args) override {
      if constexpr (std::is_void_v<R>) {
        _function.call(_runtime, JSIConverter<std::decay_t<Args>, void>::toJSI(_runtime, std::forward<Args>(args))...);
      } else {
        jsi::Value result = _function.call(_runtime, JSIConverter<std::decay_t<Args>, void>::toJSI(_runtime, std::forward<Args>(args))...);
        return JSIConverter<R, void>::fromJSI(_runtime, result);
      }
    }
    
    [[nodiscard]]
    BorrowingReference<jsi::Function> escapeFunction() {
      jsi::Function copiedFunction = jsi::Value(_runtime, _function).getObject(_runtime).getFunction(_runtime);
      auto cache = JSICache::getOrCreateCache(_runtime);
      return cache.makeShared(std::move(copiedFunction));
    }
  private:
    jsi::Runtime& _runtime;
    jsi::Function _function;
  };
  std::variant<NativeCallback, JSCallback> _impl;
};

/**
 * A synchronous escaped Callback to either JS (`jsi::Function`) or native (`std::function`).
 *
 * EscapedSyncCallback is escapable, meaning it can be called "later", e.g. stored
 * as a class member and invoked on a later point in time.
 *
 * EscapedSyncCallback is sync, meaning it has to be called on the same Thread as
 * it was created on to safely access the JS Runtime.
 */
template <typename R, typename... Args>
class EscapedSyncCallback<R(Args...)> final {
  class JSCallback;
public:
  static EscapedSyncCallback make(jsi::Runtime& runtime, BorrowingReference<jsi::Function>&& function) {
    return EscapedSyncCallback(JSCallback(runtime, std::move(function)));
  }
  static EscapedSyncCallback make(const std::function<R(Args...)>& function) {
    return EscapedSyncCallback(function);
  }
public:
  EscapedSyncCallback(const EscapedSyncCallback& other) = default;
  EscapedSyncCallback(EscapedSyncCallback&& other) = default;
  ~EscapedSyncCallback() = default;
private:
  EscapedSyncCallback(const std::function<R(Args...)>& function): _impl(function) { }
  
private:
  struct JSCallback {
  public:
    JSCallback(jsi::Runtime& runtime, BorrowingReference<jsi::Function>&& function): _runtime(runtime), _function(std::move(function)) { }
    R operator()(Args&&... args) override {
      MicrotaskScope scope(_runtime);
      if constexpr (std::is_void_v<R>) {
        _function->call(_runtime, JSIConverter<std::decay_t<Args>, void>::toJSI(_runtime, std::forward<Args>(args))...);
      } else {
        jsi::Value result = _function->call(_runtime, JSIConverter<std::decay_t<Args>, void>::toJSI(_runtime, std::forward<Args>(args))...);
        return JSIConverter<R, void>::fromJSI(_runtime, result);
      }
    }
  private:
    jsi::Runtime& _runtime;
    BorrowingReference<jsi::Function> _function;
  };
  std::function<R(Args...)> _impl;
};

} // namespace margelo::nitro

#include <NitroModulesCxx/JSIConverter.hpp>
