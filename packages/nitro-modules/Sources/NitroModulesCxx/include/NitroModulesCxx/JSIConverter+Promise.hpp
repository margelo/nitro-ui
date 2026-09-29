//
// Created by Marc Rousavy on 21.02.24.
//

#pragma once

// Forward declare a few of the common types that might have cyclic includes.
namespace margelo::nitro {

template <typename T, typename Enable>
struct JSIConverter;
} // namespace margelo::nitro

#include <NitroModulesCxx/CommonGlobals.hpp>
#include <NitroModulesCxx/JSIConverter.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>
#include <NitroModulesCxx/Null.hpp>
#include <NitroModulesCxx/Promise.hpp>
#include <NitroModulesCxx/PropNameIDCache.hpp>
#include <exception>
#include <jsi/jsi.h>
#include <memory>

namespace margelo::nitro {

using namespace facebook;
  
  // Promise<T, std::exception> <> Promise<T>
  template <typename TResult>
  struct JSIConverter<Promise<TResult>> final {
    static_assert(!std::is_void_v<TResult>, "Use the JSIConverter<Promise<void>> specialization!");
    
    static inline Promise<TResult> fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
      // Create new Promise and prepare onResolved / onRejected callbacks
      auto promise = Promise<TResult>::pending();
      // TODO: Use JSIConverter<std::function>? We don't need to deprecate that ig
      auto thenCallback = jsi::Function::createFromHostFunction(runtime,
                                                                PropNameIDCache::get(runtime, "then"),
                                                                1,
                                                                [promise](jsi::Runtime& runtime,
                                                                          const jsi::Value& thisValue,
                                                                          const jsi::Value* args,
                                                                          size_t count) -> jsi::Value {
        // T: resolve(T)
        TResult result = JSIConverter<TResult>::fromJSI(runtime, args[0]);
        promise.resolve(std::move(result));
        return jsi::Value::undefined();
      });
      // TODO: Use JSIConverter<std::function>? We don't need to deprecate that ig
      auto catchCallback = jsi::Function::createFromHostFunction(runtime,
                                                                 PropNameIDCache::get(runtime, "catch"),
                                                                 1,
                                                                 [promise](jsi::Runtime& runtime,
                                                                           const jsi::Value& thisValue,
                                                                           const jsi::Value* args,
                                                                           size_t count) -> jsi::Value {
        auto error = JSIConverter<std::exception_ptr>::fromJSI(runtime, args[0]);
        promise.reject(std::move(error));
        return jsi::Value::undefined();
      });

      // Chain .then listeners on JS Promise (onResolved and onRejected)
      jsi::Object jsPromise = value.asObject(runtime);
      jsi::Function thenFn = jsPromise.getProperty(runtime, PropNameIDCache::get(runtime, "then")).asObject(runtime).getFunction(runtime);
      thenFn.callWithThis(runtime, jsPromise, thenCallback, catchCallback);

      return promise;
    }

    static inline jsi::Value toJSI(jsi::Runtime& runtime, const Promise<TResult>& promise) {
      if (const TResult* result = promise.getResultOrNull()) {
        // It's already resolved!
        jsi::Value jsResult = JSIConverter<TResult>::toJSI(runtime, *result);
        return CommonGlobals::Promise::resolved(runtime, std::move(jsResult));
      } else if (const std::exception_ptr* error = promise.getErrorOrNull()) {
        // It's already rejected!
        jsi::Value jsError = JSIConverter<std::exception_ptr>::toJSI(runtime, *error);
        return CommonGlobals::Promise::rejected(runtime, std::move(jsError));
      } else {
        // It's pending, add listeners for later.
        jsi::HostFunctionType executor = [promise](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* arguments,
                                                   size_t) -> jsi::Value {
          // Add resolver listener
          auto resolver = JSIConverter<std::function<void(TResult)>>::fromJSI(runtime, arguments[0]);
          promise.addOnResolvedListener(std::move(resolver));
          // Add rejecter listener
          auto rejecter = JSIConverter<std::function<void(std::exception_ptr)>>::fromJSI(runtime, arguments[1]);
          promise.addOnRejectedListener(std::move(rejecter));

          return jsi::Value::undefined();
        };
        return CommonGlobals::Promise::callConstructor(runtime, std::move(executor));
      }
    }

    static inline bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
      if (!value.isObject()) {
        return false;
      }
      jsi::Object object = value.getObject(runtime);
      return CommonGlobals::Promise::isInstanceOf(runtime, object);
    }
  };
  
  // Promise<void> <> Promise<undefined>
  template <>
  struct JSIConverter<Promise<void>> final {
    static Promise<void> fromJSI(jsi::Runtime& runtime, const jsi::Value& value);
    static jsi::Value toJSI(jsi::Runtime& runtime, const Promise<void>& promise);
    static bool canConvert(jsi::Runtime& runtime, const jsi::Value& value);
  };

} // namespace margelo::nitro
