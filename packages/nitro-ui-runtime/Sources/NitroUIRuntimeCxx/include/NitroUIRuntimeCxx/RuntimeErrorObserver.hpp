#pragma once

#include <exception>

namespace margelo::nitro::runtime {

using RuntimeErrorCallback = void (*)(const char* source, const char* message);

/// Installs or clears the process-wide runtime error observer (used in Release builds for OTA rollback).
void setRuntimeErrorCallback(RuntimeErrorCallback callback) noexcept;

/// Forwards an exception to the installed runtime error observer, if any.
void reportRuntimeError(const char* source, std::exception_ptr error) noexcept;

/// Forwards a formatted error message to the installed runtime error observer, if any.
void reportRuntimeErrorMessage(const char* source, const char* message) noexcept;

} // namespace margelo::nitro::runtime
