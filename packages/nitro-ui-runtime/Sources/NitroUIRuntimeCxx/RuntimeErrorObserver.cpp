#include <NitroUIRuntimeCxx/RuntimeErrorObserver.hpp>
#include <atomic>
#include <stdexcept>
#include <string>

namespace margelo::nitro::runtime {

namespace {
std::atomic<RuntimeErrorCallback> gErrorCallback{nullptr};
} // namespace

void setRuntimeErrorCallback(RuntimeErrorCallback callback) noexcept {
  gErrorCallback.store(callback, std::memory_order_release);
}

void reportRuntimeErrorMessage(const char* source, const char* message) noexcept {
  auto callback = gErrorCallback.load(std::memory_order_acquire);
  if (callback == nullptr) {
    return;
  }
  const char* safeSource = source != nullptr ? source : "Runtime";
  const char* safeMessage = message != nullptr ? message : "Unknown error";
  try {
    callback(safeSource, safeMessage);
  } catch (...) {
    // Error observers must never throw across C++ noexcept boundaries.
  }
}

void reportRuntimeError(const char* source, std::exception_ptr error) noexcept {
  auto callback = gErrorCallback.load(std::memory_order_acquire);
  if (callback == nullptr || error == nullptr) {
    return;
  }
  std::string message = "Unknown native exception";
  try {
    std::rethrow_exception(error);
  } catch (const std::exception& exception) {
    if (exception.what() != nullptr) {
      message = exception.what();
    }
  } catch (...) {
    // Keep default fallback message.
  }
  reportRuntimeErrorMessage(source, message.c_str());
}

} // namespace margelo::nitro::runtime
