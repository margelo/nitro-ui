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

namespace margelo::nitro {

template <typename Signature>
class Callback;

template <typename R, typename... Args>
class Callback<R(Args...)> final {
  class Impl;
  friend JSIConverter<Callback, void>;
public:
  static Callback make(jsi::Runtime& runtime, jsi::Function&& function) {
    return Callback(std::make_shared<JSImpl>(runtime, std::move(function)));
  }
  static Callback make(std::function<R(Args...)>&& function) {
    return Callback(std::make_shared<NativeImpl>(std::move(function)));
  }
public:
  Callback(const Callback& other) = delete;
  Callback(Callback&& other) = delete;
  ~Callback() = default;
private:
  explicit Callback(std::unique_ptr<Impl> impl): _impl(std::move(impl)) {}

public:
  [[nodiscard]] R call(Args... args) const {
    return _impl->callSync(std::forward<Args>(args)...);
  }

private:
  std::unique_ptr<Impl> _impl;

  // ------------------------------------------------------------------
  // ------------------------- Implementation -------------------------
  // ------------------------------------------------------------------

private:
  class Impl {
  public:
    virtual R operator()(Args&&... args) = 0;
  };
  class JSImpl final: public Impl {
  public:
    JSImpl(jsi::Runtime& runtime, jsi::Function&& function):
      _runtime(runtime), _function(std::move(function)) {
    }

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
  /**
   * A native callback (`std::function`)
   */
  class NativeImpl final: public Impl {
  public:
    explicit NativeImpl(std::function<R(Args...)>&& function): _function(std::move(function)) { }

  public:
    R operator()(Args&&... args) override {
      return _function(std::forward<Args>(args)...);
    }
  private:
    std::function<R(Args...)> _function;
  };
};

} // namespace margelo::nitro

#include <NitroModulesCxx/JSIConverter.hpp>
