//
// Created by Marc Rousavy on 21.02.24.
//

#pragma once

#include <NitroModulesCxx/CommonGlobals.hpp>
#include <NitroModulesCxx/JSIConverter.hpp>
#include <exception>
#include <jsi/jsi.h>

namespace margelo::nitro {

using namespace facebook;

// std::exception_ptr <> Error
template <>
struct JSIConverter<std::exception_ptr> final {
  // Promise rejections may contain any JS value, including primitives.
  static std::exception_ptr fromJSI(jsi::Runtime& runtime, const jsi::Value& error);
  static jsi::Value toJSI(jsi::Runtime& runtime, const std::exception_ptr& exception);
  static inline bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    if (!value.isObject()) {
      return false;
    }
    jsi::Object object = value.getObject(runtime);
    return CommonGlobals::Error::isInstanceOf(runtime, object);
  }
};

} // namespace margelo::nitro
