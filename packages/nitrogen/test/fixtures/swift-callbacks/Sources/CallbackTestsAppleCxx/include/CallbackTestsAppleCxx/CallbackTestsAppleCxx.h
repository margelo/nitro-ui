#pragma once
#include "../../../../Generated/CallbackTests-Swift-Cxx-Bridge.hpp"
namespace CallbackProbe {
  using namespace margelo::nitro::callbacktests::swift_bridge;
  Callback_void makeThrowingVoidCallback();
  Callback_double_double makeThrowingNumberCallback();
  Callback_double_double makeSuccessfulNumberCallback();
  Callback_swift__String_swift__String makeThrowingStringCallback();
}
