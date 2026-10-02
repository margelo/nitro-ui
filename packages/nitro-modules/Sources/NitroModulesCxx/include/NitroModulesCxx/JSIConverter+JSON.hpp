//
// Created by Marc Rousavy on 21.02.24.
//

#pragma once

#include <NitroModulesCxx/JSIConverter.hpp>
#include <NitroModulesCxx/JSON.hpp>
#include <NitroModulesCxx/JSIHelpers.hpp>
#include <NitroModulesCxx/PropNameIDCache.hpp>
#include <jsi/jsi.h>
#include <memory>

namespace margelo::nitro {

using namespace facebook;

// JSON <> unknown
template <>
struct JSIConverter<JSON> final {
  static JSON fromJSI(jsi::Runtime& runtime, const jsi::Value& arg) {
    jsi::String string = CommonGlobals::JSON::stringify(runtime, arg);
    return JSON(string.utf8(runtime));
  }
  static jsi::Value toJSI(jsi::Runtime& runtime, const JSON& value) {
    const std::string& string = value.stringRepresentation;
    return jsi::Value::createFromJsonUtf8(runtime, reinterpret_cast<const uint8_t*>(string.data()), string.length());
  }
  static bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    return true;
  }
};

} // namespace margelo::nitro
