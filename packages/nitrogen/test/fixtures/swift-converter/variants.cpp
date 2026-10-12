#include "InteropTest-Swift-Cxx-Umbrella.hpp"
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <hermes/hermes.h>
#include <cassert>

using namespace margelo::nitro;

namespace {
class ImmediateDispatcher final : public Dispatcher {
public:
  void runSync(std::function<void()>&& function) override {
    function();
  }
  void runAsync(std::function<void()>&& function) override {
    function();
  }
  bool isOnDispatcher() override {
    return true;
  }
};
} // namespace

void testVariantJSCallbacks() {
  auto config = ::hermes::vm::RuntimeConfig::Builder().withMicrotaskQueue(true).build();
  auto runtime = facebook::hermes::makeHermesRuntime(config);
  auto function = runtime->evaluateJavaScript(std::make_shared<jsi::StringBuffer>(
      "value => typeof value === 'string' ? value + '!' : value + 1"), "swift-variant-callback-test.js")
                      .asObject(*runtime).asFunction(*runtime);
  auto dispatcher = std::make_shared<ImmediateDispatcher>();
  using Variant = std::variant<std::string, double>;
  using SwiftVariant = InteropTest::Variant_String_Double_cxx;
  using VariantConverter = SwiftConverter<Variant, SwiftVariant>;
  using CppCallback = Callback<Variant(const Variant&)>;
  using SwiftCallback = Callback<SwiftVariant(const SwiftVariant&)>;
  using CallbackConverter = SwiftConverter<CppCallback, SwiftCallback>;
  auto cpp = CppCallback::make(*runtime, BorrowingReference(new jsi::Function(std::move(function))), dispatcher);
  auto swift = CallbackConverter::toSwift(cpp);
  for (const auto& [input, expected] : {std::pair{Variant("text"), Variant("text!")},
                                      std::pair{Variant(41.0), Variant(42.0)}}) {
    auto swiftInput = VariantConverter::toSwift(input);
    assert(VariantConverter::fromSwift(swift.callSync(swiftInput)) == expected);
    auto result = swift.callAsync(swiftInput);
    assert(result.getResultOrNull() && VariantConverter::fromSwift(*result.getResultOrNull()) == expected);
  }
  assert(JSIConverter<SwiftVariant>::canConvert(*runtime, jsi::Value(42.0)));
  assert(!JSIConverter<SwiftVariant>::canConvert(*runtime, jsi::Value::null()));
}
