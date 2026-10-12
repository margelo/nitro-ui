#include "../../Generated/CallbackTests-Swift-Cxx-Bridge.cpp"
#include <CallbackTestsAppleCxx/CallbackTestsAppleCxx.h>

namespace CallbackProbe {
  Callback_void makeThrowingVoidCallback() {
    return Callback_void::make([]() {
      throw facebook::jsi::JSError(facebook::jsi::Value::undefined(), "JS void failure", "test stack");
    });
  }
  Callback_double_double makeThrowingNumberCallback() {
    return Callback_double_double::make([](double) -> double {
      throw facebook::jsi::JSError(facebook::jsi::Value::undefined(), "JS number failure", "test stack");
    });
  }
  Callback_double_double makeSuccessfulNumberCallback() {
    return Callback_double_double::make([](double value) -> double { return value * 2; });
  }
  Callback_swift__String_swift__String makeThrowingStringCallback() {
    return Callback_swift__String_swift__String::make([](const swift::String&) -> swift::String {
      throw facebook::jsi::JSError(facebook::jsi::Value::undefined(), "JS string failure", "test stack");
    });
  }
}
