#pragma once

#include <NitroModulesAppleCxx/Result.hpp>
#include <type_traits>

// The consuming translation unit includes the compiler-generated Swift definitions.
#ifndef SWIFT_SWIFT_H
#error Include your generated -Swift.h header before SwiftResult.hpp.
#endif

namespace margelo::nitro {

namespace detail {
template <typename T>
inline constexpr bool isSwiftResultStatus = false;

template <typename OwnerTag>
inline constexpr bool isSwiftResultStatus<Result<void, OwnerTag>> = true;
} // namespace detail

/**
 * Calls initializer with Swift-owned storage for T. The initializer returns
 * Result<void, OwnerTag> and initializes T through the pointer only on success.
 * On success, the initialized value is transferred into Result<T>.
 */
template <typename T, typename Initializer>
  requires detail::isSwiftResultStatus<std::invoke_result_t<Initializer&, void*>>
Result<T> withSwiftResult(Initializer&& initializer) {
  using Status = std::invoke_result_t<Initializer&, void*>;
  auto status = Status::withValue();
  auto value = NitroModulesAppleSwift::tryMakeSwiftValue<T>([&](void* storage) {
    try {
      status = initializer(storage);
    } catch (...) {
      // We have to catch & extract the C++ exception here because we're
      // still in a Swift stack frame, and throwing here would crash as Swift
      // cannot catch C++ exceptions yet.
      status = Status::withError(std::current_exception());
    }
    return status.hasValue();
  });
  if (status.hasError()) [[unlikely]] {
    return Result<T>::withError(status.error());
  }
  return Result<T>::withValue(value.get());
}

} // namespace margelo::nitro
