//
//  SwiftConverter.hpp
//  NitroModules
//

#pragma once

// Use the consuming module's Swift definitions to avoid duplicate C++ type metadata.
#ifndef SWIFT_SWIFT_H
#error Include your generated -Swift.h header before SwiftConverter.hpp.
#endif

#include <concepts>

namespace margelo::nitro {

/**
 * Converts C++ type T to and from its SwiftType without a JavaScript runtime.
 * Types with Swift interop metadata (primitives, exported Swift types, and imported C++ types) pass through unchanged.
 * Specialize SwiftConverter<T> to provide a different Swift representation.
 */
template <typename T>
struct SwiftConverter final {
  SwiftConverter() = delete;
};

// Swift's generated header supplies metadata for types that can pass through unchanged.
template <typename T>
  requires swift::isUsableInGenericContext<T>
struct SwiftConverter<T> final {
  SwiftConverter() = delete;

  using SwiftType = T;

  static inline T fromSwift(const SwiftType& value) {
    return value;
  }

  static inline SwiftType toSwift(const T& value) {
    return value;
  }
};

/**
 * Requires a bidirectional converter whose SwiftType can be used in Swift generics.
 * Unsupported types evaluate to false, including unsupported elements in arrays and optionals.
 */
template <typename T>
concept SwiftConvertible = requires(const T& cppValue, const typename SwiftConverter<T>::SwiftType& swiftValue) {
  requires swift::isUsableInGenericContext<typename SwiftConverter<T>::SwiftType>;
  { SwiftConverter<T>::fromSwift(swiftValue) } -> std::same_as<T>;
  { SwiftConverter<T>::toSwift(cppValue) } -> std::same_as<typename SwiftConverter<T>::SwiftType>;
};

} // namespace margelo::nitro

#include <NitroModulesSwiftBridge/SwiftConverter+AnyJSON.hpp>
#include <NitroModulesSwiftBridge/SwiftConverter+Array.hpp>
#include <NitroModulesSwiftBridge/SwiftConverter+Optional.hpp>
#include <NitroModulesSwiftBridge/SwiftConverter+String.hpp>
