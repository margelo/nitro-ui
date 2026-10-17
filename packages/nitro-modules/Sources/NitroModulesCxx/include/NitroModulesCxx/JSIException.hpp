#pragma once

#include <exception>
#include <jsi/jsi.h>

namespace margelo::nitro {

/** Retains a thrown JS value through JSICache before it escapes into native code. */
std::exception_ptr captureJSIException(facebook::jsi::Runtime& runtime, const std::exception_ptr& exception);

/** Throws the original JS value, or a JS Error retaining the original native exception. */
[[noreturn]] void throwJSIException(facebook::jsi::Runtime& runtime, const std::exception_ptr& exception);

} // namespace margelo::nitro
