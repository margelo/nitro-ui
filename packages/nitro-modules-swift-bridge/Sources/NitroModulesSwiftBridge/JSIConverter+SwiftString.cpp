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
  swift::String result = swift::String::init();
  uint16_t pendingHighSurrogate = 0;
  auto callback = [&](bool ascii, const void* data, size_t count) {
    if (count == 0) {
      return;
    }
    const auto* units = static_cast<const char16_t*>(data);
    if (pendingHighSurrogate != 0) {
      uint16_t pair[] = {pendingHighSurrogate, 0};
      size_t pairSize = 1;
      if (!ascii && units[0] >= 0xDC00 && units[0] <= 0xDFFF) {
        pair[1] = units[0];
        pairSize = 2;
        ++units;
        --count;
      }
      NitroModulesAppleSwift::StringUtils::appendUTF16(result, pair, pairSize);
      pendingHighSurrogate = 0;
    }
    if (ascii) {
      NitroModulesAppleSwift::StringUtils::appendASCII(result, static_cast<const uint8_t*>(data), count);
    } else {
      // A surrogate pair can straddle two JSI callbacks. Decode it together.
      if (count != 0 && units[count - 1] >= 0xD800 && units[count - 1] <= 0xDBFF) {
        pendingHighSurrogate = units[--count];
      }
      if (count != 0) {
        NitroModulesAppleSwift::StringUtils::appendUTF16(result, reinterpret_cast<const uint16_t*>(units), count);
      }
    }
  };
  string.getStringData(runtime, callback);
  if (pendingHighSurrogate != 0) {
    NitroModulesAppleSwift::StringUtils::appendUTF16(result, &pendingHighSurrogate, 1);
  }
  return result;
}

jsi::String JSIConverter<swift::String>::toJSI(jsi::Runtime& runtime, const swift::String& value) {
  return jsi::String::createFromUtf8(runtime, static_cast<std::string>(value));
}

bool JSIConverter<swift::String>::canConvert(jsi::Runtime&, const jsi::Value& value) {
  return value.isString();
}

} // namespace margelo::nitro
