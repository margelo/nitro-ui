//
//  SwiftConverter+AnyJSON.hpp
//  NitroModulesSwiftBridge
//

#pragma once

#include <NitroModulesCxx/AnyJSON.hpp>
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>

namespace NitroModulesAppleSwift {
class AnyJSON;
}

namespace margelo::nitro {

template <>
struct SwiftConverter<AnyJSON> final {
  using SwiftType = NitroModulesAppleSwift::AnyJSON;

  static AnyJSON fromSwift(const SwiftType& value);
  static SwiftType toSwift(const AnyJSON& value);
};

} // namespace margelo::nitro
