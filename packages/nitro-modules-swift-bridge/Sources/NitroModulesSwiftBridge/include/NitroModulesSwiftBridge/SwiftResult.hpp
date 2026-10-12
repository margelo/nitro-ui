#pragma once

#include <NitroModulesAppleCxx/Result.hpp>
#include <NitroModulesAppleCxx/SwiftResultConsumer.hpp>
#include <concepts>
#include <optional>
#include <utility>

// The consuming translation unit includes the compiler-generated Swift definitions.
#ifndef SWIFT_SWIFT_H
#error Include your generated -Swift.h header before SwiftResult.hpp.
#endif

namespace margelo::nitro {

/**
 * Copies a result while Swift lends it, then returns the owning value.
 * The invoker calls the consumer exactly once on success and returns a successful
 * Result<void>, or returns an error without calling the consumer.
 */
template <typename T, typename Invoker>
  requires requires(Invoker& invoker, const SwiftResultConsumer& consumer) {
    { invoker(consumer) } -> std::same_as<Result<void>>;
  }
T withSwiftResultConsumer(Invoker&& invoker) {
  struct State {
    std::optional<T> result;
    std::exception_ptr error;
  } state;
  SwiftResultConsumer consumer(&state, [](void* context, const void* storage) noexcept {
    auto& state = *static_cast<State*>(context);
    try {
      // Construct T in place without copying a temporary Swift wrapper.
      struct CopyFromSwift {
        const void* storage;
        operator T() const { return NitroModulesAppleSwift::copySwiftValue<T>(storage); }
      };
      state.result.emplace(CopyFromSwift{storage});
    } catch (...) {
      state.error = std::current_exception();
    }
  });
  auto status = invoker(consumer);
  if (status.hasError()) [[unlikely]] {
    std::rethrow_exception(status.error());
  }
  if (state.error != nullptr) [[unlikely]] {
    std::rethrow_exception(state.error);
  }
  return std::move(state.result.value());
}

/**
 * Calls initializer with Swift-owned storage for T. The initializer returns
 * Result<void> and initializes T through the pointer only on success.
 * On success, the initialized value is transferred into Result<T>.
 */
template <typename T, typename Initializer>
  requires requires(Initializer& initializer, void* storage) {
    { initializer(storage) } -> std::same_as<Result<void>>;
  }
Result<T> withSwiftResult(Initializer&& initializer) {
  auto status = Result<void>::withValue();
  auto value = NitroModulesAppleSwift::tryMakeSwiftValue<T>([&](void* storage) {
    try {
      status = initializer(storage);
    } catch (...) {
      // We have to catch & extract the C++ exception here because we're
      // still in a Swift stack frame, and throwing here would crash as Swift
      // cannot catch C++ exceptions yet.
      status = Result<void>::withError(std::current_exception());
    }
    return status.hasValue();
  });
  if (status.hasError()) [[unlikely]] {
    return Result<T>::withError(status.error());
  }
  return Result<T>::withValue(value.get());
}

} // namespace margelo::nitro
