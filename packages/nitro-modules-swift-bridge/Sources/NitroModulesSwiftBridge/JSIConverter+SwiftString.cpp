//
//  JSIConverter+SwiftString.cpp
//  NitroModules
//
//  Created by Marc Rousavy on 29.09.26.
//

#include <NitroModulesSwiftBridge/JSIConverter+SwiftString.hpp>

// TODO: Remove AnyMapUtils import once we migrated it over to this package for direct Swift bindings
#include <NitroModulesAppleCxx/AnyMapUtils.hpp>

// The generated header references SharedAnyMap, declared above.
#include "NitroModulesAppleSwift-Swift.h"

namespace margelo::nitro {

swift::String JSIConverter<swift::String>::fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
  jsi::String string = value.asString(runtime);
  auto callback = [](bool ascii, const void* data, size_t length) {
    
  };
  string.getStringData(runtime, callback);
  return NitroModulesAppleSwift::stringFromUTF8(reinterpret_cast<const uint8_t*>(utf8.data()), utf8.size());
}

jsi::String JSIConverter<swift::String>::toJSI(jsi::Runtime& runtime, const swift::String& value) {
  return jsi::String::createFromUtf8(runtime, static_cast<std::string>(value));
}

bool JSIConverter<swift::String>::canConvert(jsi::Runtime&, const jsi::Value& value) {
  return value.isString();
}

} // namespace margelo::nitro
