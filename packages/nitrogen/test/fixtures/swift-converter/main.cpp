#include "HybridCounterSpecSwift.hpp"
#include "InteropTest-Swift-Cxx-Umbrella.hpp"
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <cassert>
#include <iostream>

using namespace margelo::nitro;
using namespace margelo::nitro::interoptest;

struct FallibleValue {};
namespace margelo::nitro {
template <>
struct SwiftConverter<FallibleValue> {
  using SwiftType = swift::String;
  static FallibleValue fromSwift(const SwiftType&) {
    throw std::runtime_error("conversion");
  }
  static SwiftType toSwift(const FallibleValue&) {
    throw std::runtime_error("conversion");
  }
};
} // namespace margelo::nitro


int main() {
  struct Unsupported {};
  static_assert(!SwiftConvertible<Unsupported>);
  static_assert(!SwiftConvertible<std::vector<Unsupported>>);
  static_assert(!SwiftConvertible<std::optional<Unsupported>>);

  auto swiftStrings = swift::Array<swift::String>::init();
  swiftStrings.append(swift::String("hello"));
  swiftStrings.append(swift::String("😀"));
  assert((SwiftConverter<std::vector<std::string>>::fromSwift(swiftStrings) == std::vector<std::string>{"hello", "😀"}));

  using Strings = std::vector<std::optional<std::string>>;
  Strings strings = {std::string("a\0b", 3), std::nullopt, "😀"};
  assert((SwiftConverter<Strings>::fromSwift(SwiftConverter<Strings>::toSwift(strings)) == strings));
  using NestedOptional = std::optional<std::optional<std::string>>;
  NestedOptional nested(std::in_place, std::nullopt);
  assert((SwiftConverter<NestedOptional>::fromSwift(SwiftConverter<NestedOptional>::toSwift(nested)) == nested));
  using SwiftStrings = swift::Array<swift::Optional<swift::String>>;
  assert((SwiftConverter<Strings, SwiftStrings>::fromSwift(SwiftConverter<Strings, SwiftStrings>::toSwift(strings)) == strings));
  using SwiftNestedOptional = swift::Optional<swift::Optional<swift::String>>;
  assert((SwiftConverter<NestedOptional, SwiftNestedOptional>::fromSwift(
              SwiftConverter<NestedOptional, SwiftNestedOptional>::toSwift(nested)) == nested));
  auto pending = Promise<std::string>::pending();
  auto swiftPending = SwiftConverter<Promise<std::string>>::toSwift(pending);
  auto roundTrip = SwiftConverter<Promise<std::string>>::fromSwift(swiftPending);
  assert(roundTrip.isPending());
  pending.resolve("later");
  assert(roundTrip.await().get() == "later");
  auto rejected = Promise<std::string>::pending();
  auto convertedRejected = SwiftConverter<Promise<std::string>>::toSwift(rejected);
  auto exception = std::make_exception_ptr(std::runtime_error("rejected"));
  rejected.reject(std::exception_ptr(exception));
  assert(*convertedRejected.getErrorOrNull() == exception);
  auto voidPromise = Promise<void>::pending();
  auto convertedVoid = SwiftConverter<Promise<void>>::toSwift(voidPromise);
  voidPromise.resolve();
  assert(convertedVoid.isResolved());
  auto fallible = Promise<FallibleValue>::pending();
  auto failedConversion = SwiftConverter<Promise<FallibleValue>>::toSwift(fallible);
  fallible.resolve(FallibleValue{});
  assert(failedConversion.getErrorOrNull());
  auto native = InteropTest::createNativeCounter();
  auto counter = InteropTest::HybridCounterSpec_cxx::getCxxPart(native);
  assert(counter->getText() == "initial");
  counter->setText(std::nullopt);
  assert(!counter->getText());
  counter->setText(strings[0]);
  assert(counter->getText() == strings[0]);
  assert(counter->echo(*strings[0]) == strings[0]);
  try {
    counter->fail();
    assert(false);
  } catch (const std::exception& error) {
    assert(std::string(error.what()).find("Swift failure") != std::string::npos);
  }
  assert(counter->promise("resolved").await().get() == "resolved");
  std::cout << "Native Swift converter assertions passed\n";
}
