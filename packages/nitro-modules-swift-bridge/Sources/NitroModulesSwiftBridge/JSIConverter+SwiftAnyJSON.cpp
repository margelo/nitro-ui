//
//  JSIConverter+SwiftAnyJSON.cpp
//  NitroModules
//
//  Created by Marc Rousavy on 29.09.26.
//

#include <NitroModulesAppleCxx/StringBufferConsumer.hpp>
#include <NitroModulesCxx/CommonGlobals.hpp>
#include <NitroModulesSwiftBridge/JSIConverter+SwiftAnyJSON.hpp>

#include "NitroModulesAppleSwift-Swift.h"

#include <cassert>
#include <exception>
#include <optional>

namespace margelo::nitro {

NitroModulesAppleSwift::AnyJSON JSIConverter<NitroModulesAppleSwift::AnyJSON>::fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
  jsi::String string = CommonGlobals::JSON::stringify(runtime, value);
  NitroModulesAppleSwift::UTF8DataHolder data = NitroModulesAppleSwift::UTF8DataHolder::init();
  auto callback = [&](bool ascii, const void* bytes, size_t count) {
    if (count == 0) {
      return;
    }
    assert(bytes != nullptr);
    // JSI owns these borrowed chunks. Only touch the Swift buffer inside this callback.
    if (ascii) {
      data.appendASCII(static_cast<const uint8_t*>(bytes), count);
    } else {
      data.appendUTF16(static_cast<const uint16_t*>(bytes), count);
    }
  };
  string.getStringData(runtime, callback);
  data.flushPendingHighSurrogate();
  return NitroModulesAppleSwift::AnyJSON::init(data);
}

jsi::Value JSIConverter<NitroModulesAppleSwift::AnyJSON>::toJSI(jsi::Runtime& runtime, const NitroModulesAppleSwift::AnyJSON& value) {
  struct Context {
    jsi::Runtime& runtime;
    std::optional<jsi::Value> result;
    std::exception_ptr error;
  } context{runtime, std::nullopt, nullptr};
  StringBufferConsumer consumer(&context, [](void* raw, const void* bytes, size_t count, StringEncoding) noexcept {
    auto& ctx = *static_cast<Context*>(raw);
    // Finish parsing while Swift lends the bytes. Exceptions must not unwind through Swift.
    try {
      ctx.result.emplace(jsi::Value::createFromJsonUtf8(ctx.runtime, static_cast<const uint8_t*>(bytes), count));
    } catch (...) {
      ctx.error = std::current_exception();
    }
  });
  value.withUTF8(consumer);
  if (context.error) {
    std::rethrow_exception(context.error);
  }
  return std::move(context.result.value());
}

bool JSIConverter<NitroModulesAppleSwift::AnyJSON>::canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
  return value.isNull() || value.isBool() || value.isNumber() || value.isString() ||
         (value.isObject() && !value.getObject(runtime).isFunction(runtime));
}

} // namespace margelo::nitro
