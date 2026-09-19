//
// Created by Marc Rousavy on 21.02.24.
//

#pragma once

// Forward declare a few of the common types that might have cyclic includes.
namespace margelo::nitro {
class JSICache;

template <typename T, typename Enable>
struct JSIConverter;

template <typename Signature>
class JSCallback;
} // namespace margelo::nitro

#include <NitroModulesCxx/Dispatcher.hpp>
#include <NitroModulesCxx/JSICache.hpp>
#include <NitroModulesCxx/PromiseType.hpp>
#include <NitroModulesCxx/PropNameIDCache.hpp>
#include <jsi/jsi.h>
#include <type_traits>
#include <utility>

namespace margelo::nitro {

using namespace facebook;

// [](Args...) -> T {} <> (Args...) => T
template <typename R, typename... Args>
struct JSIConverter<JSCallback<R(Args...)>> final {
  // TODO: Implement `JSCallback` caching via `jsi::NativeState` on the JS object?
  //       In fromJSI() we can try unwrapping JSCallback from the JS Object's NativeState
  //       In toJSI() we can pass a JSI Function directly to JS instead of wrapping it in a jsi::HostFunction

  static inline JSCallback<R(Args...)> fromJSI(jsi::Runtime& runtime, const jsi::Value& arg) {
    jsi::Function function = arg.asObject(runtime).asFunction(runtime);
    BorrowingReference<jsi::Function> sharedFunction;
    {
      // JSICache RAII should live as short as possible
      JSICacheReference cache = JSICache::getOrCreateCache(runtime);
      sharedFunction = cache.makeShared(std::move(function));
    }
    return JSCallback<R(Args...)>::make(runtime, std::move(sharedFunction));
  }

  static inline jsi::Value toJSI(jsi::Runtime& runtime, JSCallback<R(Args...)>&& callback) {
    jsi::HostFunctionType jsFunction = [callback = std::move(callback)](jsi::Runtime& runtime,  //
                                                                        const jsi::Value&,      //
                                                                        const jsi::Value* args, //
                                                                        size_t count) -> jsi::Value {
      // TODO: If `JSCallback` holds a JSImpl, we can call that directly,
      //       otherwise this goes a full roundtrip through the `JSIConverter`.
      if (count != sizeof...(Args)) [[unlikely]] {
        throw jsi::JSError(runtime, "Function expected " + std::to_string(sizeof...(Args)) + " arguments, but received " +
                                        std::to_string(count) + "!");
      }
      return callCallback(runtime, callback, args, std::index_sequence_for<Args...>{});
    };
    return jsi::Function::createFromHostFunction(runtime,                                       //
                                                 PropNameIDCache::get(runtime, "hostFunction"), //
                                                 sizeof...(Args),                               //
                                                 std::move(jsFunction));
  }

  static inline jsi::Value toJSI(jsi::Runtime& runtime, const JSCallback<R(Args...)>& function) {
    JSCallback<R(Args...)> copy = function;
    return toJSI(runtime, std::move(copy));
  }

  static inline bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    if (value.isObject()) {
      jsi::Object object = value.getObject(runtime);
      return object.isFunction(runtime);
    }
    return false;
  }

private:
  template <size_t... Is>
  static inline jsi::Value callCallback(jsi::Runtime& runtime,
                                        const JSCallback<R(Args...)>& callback,
                                        const jsi::Value* args,
                                        std::index_sequence<Is...>) {
    if constexpr (std::is_void_v<R>) {
      callback.callSync(JSIConverter<std::decay_t<Args>>::fromJSI(runtime, args[Is])...);
      return jsi::Value::undefined();
    } else {
      R result = callback.callSync(JSIConverter<std::decay_t<Args>>::fromJSI(runtime, args[Is])...);
      return JSIConverter<std::decay_t<R>>::toJSI(runtime, std::forward<R>(result));
    }
  }
};


// [](Args...) -> T {} <> (Args...) => T
template <typename R, typename... Args>
struct JSIConverter<std::function<R(Args...)>> final {
  // Void and Promise-returning callbacks are dispatched asynchronously.
  inline static constexpr bool isAsync = is_promise_v<R> || std::is_void_v<R>;
  // Promise<T> -> T
  using ActualR = std::conditional_t<isAsync, promise_type_v<R>, R>;

  static inline std::function<R(Args...)> fromJSI(jsi::Runtime& runtime, const jsi::Value& arg) {
    auto callback = JSIConverter<JSCallback<ActualR(Args...)>>::fromJSI(runtime, arg);
    return [callback = std::move(callback)](Args&&... args) -> R {
      if constexpr (std::is_void_v<R>) {
        callback.callAsyncAndForget(std::forward<Args>(args)...);
      } else if constexpr (isAsync) {
        return callback.callAsync(std::forward<Args>(args)...);
      } else {
        return callback.callSync(std::forward<Args>(args)...);
      }
    };
  }

  static inline jsi::Value toJSI(jsi::Runtime& runtime, std::function<R(Args...)>&& function) {
    auto callback = JSCallback<R(Args...)>::make(std::move(function));
    return JSIConverter<JSCallback<R(Args...)>>::toJSI(runtime, std::move(callback));
  }

  static inline jsi::Value toJSI(jsi::Runtime& runtime, const std::function<R(Args...)>& function) {
    std::function<R(Args...)> copy = function;
    return toJSI(runtime, std::move(copy));
  }

  static inline bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    return JSIConverter<JSCallback<R(Args...)>>::canConvert(runtime, value);
  }
};

} // namespace margelo::nitro

#include <NitroModulesCxx/JSCallback.hpp>
#include <NitroModulesCxx/Callback.hpp>
