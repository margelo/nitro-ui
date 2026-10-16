//
//  SwiftConverter+AnyJSON.hpp
//  NitroModulesSwiftBridge
//

#pragma once

#include <NitroModulesCxx/AnyJSON.hpp>
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>

namespace margelo::nitro {

// Swift uses the C++ AnyJSON directly. It has no Swift generic metadata, so it
// cannot use the pass-through converter.
template <>
struct SwiftConverter<AnyJSON> final {
  using SwiftType = AnyJSON;

  static inline AnyJSON fromSwift(const SwiftType& value) {
    return value;
  }

  static inline SwiftType toSwift(const AnyJSON& value) {
    return value;
  }
};

} // namespace margelo::nitro
