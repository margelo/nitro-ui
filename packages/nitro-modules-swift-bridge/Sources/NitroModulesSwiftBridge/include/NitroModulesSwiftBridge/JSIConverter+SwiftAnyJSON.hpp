//
//  JSIConverter+SwiftAnyJSON.hpp
//  NitroModulesSwiftBridge
//
//  Created by Marc Rousavy on 02.10.26.
//

#pragma once

#include <NitroModulesCxx/JSIConverter.hpp>

namespace NitroModulesAppleSwift {
struct AnyJSON;
}

namespace margelo::nitro {

using namespace facebook;

template <>
struct JSIConverter<NitroModulesAppleSwift::AnyJSON> {
  static NitroModulesAppleSwift::AnyJSON fromJSI(jsi::Runtime& runtime, const jsi::Value& value);
  static jsi::Value toJSI(jsi::Runtime& runtime, const NitroModulesAppleSwift::AnyJSON& value);
  static bool canConvert(jsi::Runtime& runtime, const jsi::Value& value);
};

} // namespace margelo::nitro
