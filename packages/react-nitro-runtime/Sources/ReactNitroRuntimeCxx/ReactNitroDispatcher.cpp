#include "ReactNitroDispatcher.hpp"
#include <NitroModulesCxx/GlobalErrorHandler.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/ThreadUtils.hpp>
#include <ReactNitroHermes/IdleGarbageCollector.hpp>
#include <cassert>
#include <dispatch/dispatch.h>
#include <hermes/hermes.h>
#include <limits>
#include <stdexcept>

namespace margelo::nitro::runtime {

using namespace margelo;
using namespace facebook;

ReactNitroDispatcher::ReactNitroDispatcher(jsi::Runtime& runtime) : _runtime(&runtime) {}

ReactNitroDispatcher::~ReactNitroDispatcher() {
  stopIdleGarbageCollection();
}

void ReactNitroDispatcher::enableIdleGarbageCollection(facebook::hermes::HermesRuntime& runtime) {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && "Configure idle GC on the runtime's thread!");
  assert(_idleGCObserver == nullptr && "Idle GC is already configured!");
  assert(&runtime == _runtime && "Idle GC belongs to another runtime!");
#endif
  _idleGC = std::make_unique<margelo::nitro::hermes::IdleGarbageCollector>(runtime);
  auto weakDispatcher = weak_from_this();
  _idleGCObserver = CFRunLoopObserverCreateWithHandler(kCFAllocatorDefault, kCFRunLoopBeforeWaiting, true,
                                                       std::numeric_limits<CFIndex>::max(), ^(CFRunLoopObserverRef, CFRunLoopActivity) {
                                                         if (auto dispatcher = weakDispatcher.lock()) {
                                                           dispatcher->collectIdleGarbage();
                                                         }
                                                       });
  if (_idleGCObserver == nullptr) {
    throw std::bad_alloc();
  }
}

void ReactNitroDispatcher::collectIdleGarbage() noexcept {
  // A nested run loop can reach beforeWaiting while JavaScript is still on the stack.
  if (_runtime == nullptr || _entryDepth != 0) {
    return;
  }
  CFRunLoopRemoveObserver(CFRunLoopGetMain(), _idleGCObserver, kCFRunLoopDefaultMode);
  _idleGCRequested = false;
  _collectingIdleGC = true;
  try {
    withJSEntry(*_runtime, [&] { _idleGC->collectIfNeeded(); });
  } catch (...) {
    nitro::GlobalErrorHandler::reportError(nitro::ErrorSource::JSCallback, std::current_exception());
  }
  _collectingIdleGC = false;
}

void ReactNitroDispatcher::stopIdleGarbageCollection() noexcept {
  if (_idleGCObserver != nullptr) {
    CFRunLoopObserverInvalidate(_idleGCObserver);
    CFRelease(_idleGCObserver);
    _idleGCObserver = nullptr;
  }
  _idleGCRequested = false;
  _idleGC.reset();
}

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
  __block auto task = std::move(function);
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
      nitro::GlobalErrorHandler::reportError(nitro::ErrorSource::JSCallback, std::current_exception());
    }
  });
}

bool ReactNitroDispatcher::isOnDispatcher() {
  return nitro::ThreadUtils::isUIThread();
}

jsi::Runtime& ReactNitroDispatcher::getRuntime() {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && "Access the JS runtime on its thread!");
#endif
  if (_runtime == nullptr) {
    throw std::runtime_error("Cannot enter a JS runtime that has been destroyed.");
  }
  return *_runtime;
}

void ReactNitroDispatcher::enterJS(jsi::Runtime& runtime) {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && "JS entries must enter on the runtime's thread!");
  assert(&runtime == _runtime && "The JS entry belongs to another runtime!");
#endif
  ++_entryDepth;
}

void ReactNitroDispatcher::leaveJS(jsi::Runtime& runtime) noexcept {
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
  if (_entryDepth == 0 && _idleGCObserver != nullptr && !_idleGCRequested && !_collectingIdleGC) {
    _idleGCRequested = true;
    // Default mode excludes touch tracking. beforeWaiting is an opportunity to
    // collect, not a guarantee that animations have stopped or a frame has spare time.
    CFRunLoopAddObserver(CFRunLoopGetMain(), _idleGCObserver, kCFRunLoopDefaultMode);
  }
}

void ReactNitroDispatcher::invalidate() noexcept {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && "Destroy a runtime on its thread!");
  assert(_entryDepth == 0 && "Cannot destroy a runtime while it is executing JS!");
#endif
  stopIdleGarbageCollection();
  _runtime = nullptr;
}

void ReactNitroDispatcher::drainMicrotasks(jsi::Runtime& runtime) noexcept {
  constexpr int maxDrainAttempts = 255;
  for (int attempt = 0; attempt < maxDrainAttempts; ++attempt) {
    try {
      if (runtime.drainMicrotasks()) {
        return;
      }
    } catch (...) {
      // Hermes can stop at a throwing job. Report it independently of the
      // entry's result, then resume the remaining jobs.
      nitro::GlobalErrorHandler::reportError(nitro::ErrorSource::Microtask, std::current_exception());
    }
  }
  try {
    throw std::runtime_error("Stopped draining microtasks after 255 attempts!");
  } catch (...) {
    nitro::GlobalErrorHandler::reportError(nitro::ErrorSource::Microtask, std::current_exception());
  }
}

} // namespace margelo::nitro::runtime
