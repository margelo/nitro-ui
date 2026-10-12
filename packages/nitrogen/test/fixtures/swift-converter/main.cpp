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

void testJSCallbacks();
void testVariantJSCallbacks();
void testOtherConverters();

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
  int nativeCalls = 0;
  auto source = Callback<std::string(const std::string&)>::make([&](const std::string& value) {
    ++nativeCalls;
    return value + "!";
  });
  auto swiftCallback = SwiftConverter<decltype(source)>::toSwift(source);
  assert(SwiftConverter<std::string>::fromSwift(swiftCallback.callSync(swift::String("swift"))) == "swift!");
  auto convertedCallback = SwiftConverter<decltype(source)>::fromSwift(swiftCallback);
  assert(convertedCallback.callSync("sync") == "sync!");
  auto result = convertedCallback.callAsync("async");
  assert(result.getResultOrNull() && result.await().get() == "async!");
  convertedCallback.callAndForget("forget");
  assert(nativeCalls == 4);
  int voidCalls = 0;
  auto voidCallback = Callback<void(const std::string&)>::make([&](const std::string& s) {
    assert(s == "void");
    ++voidCalls;
  });
  auto convertedVoidCallback =
      SwiftConverter<decltype(voidCallback)>::fromSwift(SwiftConverter<decltype(voidCallback)>::toSwift(voidCallback));
  convertedVoidCallback.callAndForget("void");
  assert(convertedVoidCallback.callAsync("void").isResolved());
  assert(voidCalls == 2);
  testJSCallbacks();
  for (auto status : {Status::OK, Status::FAILED}) {
    assert(SwiftConverter<Status>::fromSwift(SwiftConverter<Status>::toSwift(status)) == status);
  }
  try {
    SwiftConverter<Status>::toSwift(static_cast<Status>(99));
    assert(false);
  } catch (const std::invalid_argument&) {
  }
  using Record = std::unordered_map<std::string, double>;
  Record record = {{"one", 1}, {"two", 2}};
  assert((SwiftConverter<Record, InteropTest::Record_swift__String_double>::fromSwift(
              SwiftConverter<Record, InteropTest::Record_swift__String_double>::toSwift(record)) == record));
  assert((SwiftConverter<Record, InteropTest::Record_swift__String_double>::fromSwift(
              SwiftConverter<Record, InteropTest::Record_swift__String_double>::toSwift({})).empty()));
  using Records = std::vector<Record>;
  using SwiftRecords = swift::Array<InteropTest::Record_swift__String_double>;
  Records records{record, {}};
  assert((SwiftConverter<Records, SwiftRecords>::fromSwift(SwiftConverter<Records, SwiftRecords>::toSwift(records)) == records));
  NativeFields fields(42, "hello", {"one", "two"}, Status::OK, std::nullopt);
  assert((SwiftConverter<NativeFields>::fromSwift(SwiftConverter<NativeFields>::toSwift(fields)) == fields));
  using Variant = std::variant<std::string, double>;
  for (const Variant& variant : {Variant("string"), Variant(42.0)}) {
    assert((SwiftConverter<Variant, InteropTest::Variant_String_Double_cxx>::fromSwift(
                SwiftConverter<Variant, InteropTest::Variant_String_Double_cxx>::toSwift(variant)) == variant));
  }
  using BufferVariant = std::variant<ArrayBuffer, std::string>;
  auto buffer = ArrayBuffer::allocate(4);
  BufferVariant bufferVariant(buffer);
  assert((SwiftConverter<BufferVariant, InteropTest::Variant_ArrayBuffer_String_cxx>::fromSwift(
              SwiftConverter<BufferVariant, InteropTest::Variant_ArrayBuffer_String_cxx>::toSwift(bufferVariant)) == bufferVariant));
  using OptionalVariant = std::optional<Variant>;
  using SwiftOptionalVariant = swift::Optional<InteropTest::Variant_String_Double_cxx>;
  OptionalVariant optionalVariant(Variant(123.0));
  assert((SwiftConverter<OptionalVariant, SwiftOptionalVariant>::fromSwift(
              SwiftConverter<OptionalVariant, SwiftOptionalVariant>::toSwift(optionalVariant)) == optionalVariant));
  testVariantJSCallbacks();
  auto native = InteropTest::createNativeCounter();
  auto counter = SwiftConverter<std::shared_ptr<HybridCounterSpec>>::fromSwift(native);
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
  auto callback = Callback<std::string(const std::string&)>::make([](const std::string& s) { return s + "!"; });
  assert(counter->callback(callback) == "callback!");
  auto swiftCounter = SwiftConverter<std::shared_ptr<HybridCounterSpec>>::toSwift(counter);
  assert(SwiftConverter<std::shared_ptr<HybridCounterSpec>>::fromSwift(swiftCounter) == counter);
  assert(counter->echoObject(counter) == counter);
  assert(counter->echoStatus(Status::FAILED) == Status::FAILED);
  assert(counter->echoRecord(record) == record);
  assert(counter->echoRecord({}).empty());
  assert(counter->echoNativeFields(fields) == fields);
  for (const Variant& variant : {Variant("native"), Variant(84.0)}) {
    assert(counter->echoVariant(variant) == variant);
  }
  assert(counter->bufferVariant(bufferVariant) == bufferVariant);
  assert(counter->bufferVariant(BufferVariant("buffer alternative")) == BufferVariant("buffer alternative"));
  Payload payload("payload", {"tag"}, record, callback);
  auto convertedPayload = SwiftConverter<Payload>::fromSwift(SwiftConverter<Payload>::toSwift(payload));
  assert(convertedPayload.name == payload.name && convertedPayload.tags == payload.tags);
  assert(convertedPayload.metadata == record && convertedPayload.onChange.callSync("payload") == "payload!");
  using PayloadRecord = std::unordered_map<std::string, Payload>;
  using PayloadRecordConverter = SwiftConverter<PayloadRecord, InteropTest::Record_swift__String_InteropTest__Payload>;
  auto payloadRecord = PayloadRecordConverter::fromSwift(PayloadRecordConverter::toSwift({{"entry", payload}}));
  assert(payloadRecord.at("entry").onChange.callSync("record") == "record!");
  testOtherConverters();
  std::cout << "Native Swift converter assertions passed\n";
}
