//
//  JSIConverter+SwiftAnyJSON.cpp
//  NitroModules
//
//  Created by Marc Rousavy on 29.09.26.
//

#include <NitroModulesSwiftBridge/JSIConverter+SwiftAnyJSON.hpp>

// TODO: Remove AnyMapUtils import once we migrated it over to this package for direct Swift bindings
#include <NitroModulesAppleCxx/StringBufferConsumer.hpp>

// The generated header references SharedAnyMap, declared above.
#include "NitroModulesAppleSwift-Swift.h"

namespace margelo::nitro {

NitroModulesAppleSwift::AnyJSON JSIConverter<NitroModulesAppleSwift::AnyJSON>::fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
  jsi::String string = CommonGlobals::JSON::stringify(runtime, value);
}

jsi::Value JSIConverter<NitroModulesAppleSwift::AnyJSON>::toJSI(jsi::Runtime& runtime, const NitroModulesAppleSwift::AnyJSON& value) {
  
  const uint8_t* jsonData = nullptr;
  size_t length = 0;
  return jsi::Value::createFromJsonUtf8(runtime, jsonData, length);
}

bool JSIConverter<NitroModulesAppleSwift::AnyJSON>::canConvert(jsi::Runtime&, const jsi::Value& value) {
  return true;
}

} // namespace margelo::nitro
