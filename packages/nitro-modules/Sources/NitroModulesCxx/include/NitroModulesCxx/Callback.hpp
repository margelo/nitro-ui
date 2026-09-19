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

template <typename Signature>
class Callback;

/**
 * A Callback to either JS (`jsi::Function`) or native (`std::function`).
 * Callback is non-copyable, non-movable and non-escapable.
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
    if (auto* jsCallback = std::get_if<JSCallback>(&_impl)) {
      // It holds a JS Callback (`jsi::Function`)
      return (*jsCallback)(std::forward<Args>(args)...);
    }
    // It holds a native Callback (`std::function`)
    return std::get<NativeCallback>(_impl)(std::forward<Args>(args)...);
  }

private:
  struct JSCallback {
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
  private:
    jsi::Runtime& _runtime;
    jsi::Function _function;
  };
  std::variant<NativeCallback, JSCallback> _impl;
};

} // namespace margelo::nitro

#include <NitroModulesCxx/JSIConverter.hpp>
