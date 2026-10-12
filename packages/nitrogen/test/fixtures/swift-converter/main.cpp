#include "HybridCounterSpecSwift.hpp"
#include "InteropTest-Swift-Cxx-Umbrella.hpp"
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <cassert>
#include <iostream>

using namespace margelo::nitro;
using namespace margelo::nitro::interoptest;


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
  std::cout << "Native Swift converter assertions passed\n";
}
