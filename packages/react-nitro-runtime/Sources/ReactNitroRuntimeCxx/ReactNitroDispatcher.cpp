#include "ReactNitroDispatcher.hpp"
#include <NitroModulesCxx/GlobalErrorHandler.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/ThreadUtils.hpp>
#include <cassert>
#include <dispatch/dispatch.h>
#include <stdexcept>

namespace react_nitro {

ReactNitroDispatcher::ReactNitroDispatcher(facebook::jsi::Runtime& runtime) : _runtime(&runtime) {}

void ReactNitroDispatcher::runSync(std::function<void()>&& function) {
  if (isOnDispatcher()) {
    withJSEntry(getRuntime(), std::move(function));
    return;
  }

  auto dispatcher = shared_from_this();
  __block std::exception_ptr error;
  dispatch_sync(dispatch_get_main_queue(), ^{
    try {
      dispatcher->withJSEntry(dispatcher->getRuntime(), function);
    } catch (...) {
      error = std::current_exception();
    }
  });
  if (error != nullptr) {
    std::rethrow_exception(error);
  }
}

void ReactNitroDispatcher::runAsync(std::function<void()>&& function) {
  auto weakDispatcher = weak_from_this();
  auto task = std::move(function);
  dispatch_async(dispatch_get_main_queue(), ^{
    // A queued task can outlive a runtime reload. Check on the main thread,
    // where runtime teardown happens too, before accessing the borrowed VM.
    auto dispatcher = weakDispatcher.lock();
    if (dispatcher == nullptr || dispatcher->_runtime == nullptr) {
      return;
    }
    try {
      dispatcher->withJSEntry(*dispatcher->_runtime, task);
    } catch (...) {
      margelo::nitro::GlobalErrorHandler::reportError(margelo::nitro::ErrorSource::JSCallback, std::current_exception());
    }
  });
}

bool ReactNitroDispatcher::isOnDispatcher() {
  return margelo::nitro::ThreadUtils::isUIThread();
}

facebook::jsi::Runtime& ReactNitroDispatcher::getRuntime() {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && "Access the JS runtime on its thread!");
#endif
  if (_runtime == nullptr) {
    throw std::runtime_error("Cannot enter a JS runtime that has been destroyed.");
  }
  return *_runtime;
}

void ReactNitroDispatcher::enterJS(facebook::jsi::Runtime& runtime) {
  [[maybe_unused]] auto& activeRuntime = getRuntime();
#ifdef NITRO_DEBUG
  assert(&runtime == &activeRuntime && "The JS entry belongs to another runtime!");
#endif
  ++_entryDepth;
}

void ReactNitroDispatcher::leaveJS(facebook::jsi::Runtime& runtime) noexcept {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && "JS entries must leave on the runtime's thread!");
  assert(&runtime == _runtime && "The JS entry belongs to another runtime!");
  assert(_entryDepth > 0 && "Cannot leave a JS runtime without entering it!");
#endif
  // Keep the outer entry active while jobs run. Reentrant callbacks must not
  // start another checkpoint before the current one finishes.
  if (_entryDepth == 1) {
    drainMicrotasks(runtime);
  }
  --_entryDepth;
}

void ReactNitroDispatcher::invalidate() noexcept {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && "Destroy a runtime on its thread!");
  assert(_entryDepth == 0 && "Cannot destroy a runtime while it is executing JS!");
#endif
  _runtime = nullptr;
}

void ReactNitroDispatcher::drainMicrotasks(facebook::jsi::Runtime& runtime) noexcept {
  constexpr int maxDrainAttempts = 255;
  for (int attempt = 0; attempt < maxDrainAttempts; ++attempt) {
    try {
      if (runtime.drainMicrotasks()) {
        return;
      }
    } catch (...) {
      // Hermes can stop at a throwing job. Report it independently of the
      // entry's result, then resume the remaining jobs.
      margelo::nitro::GlobalErrorHandler::reportError(margelo::nitro::ErrorSource::Microtask, std::current_exception());
    }
  }
  try {
    throw std::runtime_error("Stopped draining microtasks after 255 attempts!");
  } catch (...) {
    margelo::nitro::GlobalErrorHandler::reportError(margelo::nitro::ErrorSource::Microtask, std::current_exception());
  }
}

} // namespace react_nitro
