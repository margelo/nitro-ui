#include "AndroidDispatcher.hpp"
#include <NitroModules/GlobalErrorHandler.hpp>
#include <NitroModules/NitroDefines.hpp>
#include <NitroModules/ThreadUtils.hpp>
#include <cassert>
#include <stdexcept>
#include <thread>

namespace margelo::nitro::runtime {

// Initialized when Android creates its first runtime on the main Looper.
static const std::thread::id& runtimeThread() {
  static const auto thread = std::this_thread::get_id();
  return thread;
}

AndroidDispatcher::AndroidDispatcher(jsi::Runtime& runtime)
    : _uiDispatcher(ThreadUtils::createUIThreadDispatcher()), _runtime(&runtime) {
  runtimeThread();
}

bool AndroidDispatcher::isOnDispatcher() {
  return std::this_thread::get_id() == runtimeThread();
}

jsi::Runtime& AndroidDispatcher::getRuntime() {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher());
#endif
  if (_runtime == nullptr)
    throw std::runtime_error("Cannot enter a destroyed JS runtime.");
  return *_runtime;
}

void AndroidDispatcher::runSync(std::function<void()>&& function) {
  if (isOnDispatcher()) {
    if (_runtime == nullptr) {
      // Its JSI values belong to a runtime that is gone. Destroying them would touch freed memory.
      new std::function<void()>(std::move(function));
      throw std::runtime_error("Cannot enter a destroyed JS runtime.");
    }
    if (!_active)
      throw std::runtime_error("The Android host is detached from its runtime.");
    withJSEntry(*_runtime, std::move(function));
    return;
  }
  auto dispatcher = shared_from_this();
  _uiDispatcher->runSync([dispatcher, task = std::move(function)]() mutable {
    // Java keeps this runnable after it runs, so take the task out and destroy it here, on the runtime's thread.
    auto local = std::move(task);
    if (dispatcher->_runtime == nullptr) {
      // Its JSI values belong to a runtime that is gone. Destroying them would touch freed memory.
      new std::function<void()>(std::move(local));
      throw std::runtime_error("Cannot enter a destroyed JS runtime.");
    }
    if (!dispatcher->_active)
      throw std::runtime_error("The Android host is detached from its runtime.");
    dispatcher->withJSEntry(*dispatcher->_runtime, local);
  });
}

void AndroidDispatcher::runAsync(std::function<void()>&& function) {
  auto weak = weak_from_this();
  _uiDispatcher->runAsync([weak, task = std::move(function)]() mutable {
    // Java keeps this runnable after it runs, so take the task out and destroy it here, on the runtime's thread.
    auto local = std::move(task);
    auto dispatcher = weak.lock();
    if (dispatcher == nullptr || dispatcher->_runtime == nullptr) {
      // The task can own JSI values of the runtime it was queued for, which is gone now. Destroying them would
      // touch freed memory, so leak the task. This only happens after a runtime is torn down.
      new std::function<void()>(std::move(local));
      return;
    }
    if (!dispatcher->_active) {
      dispatcher->_pending.push_back(std::move(local));
      return;
    }
    try {
      dispatcher->withJSEntry(*dispatcher->_runtime, local);
    } catch (...) {
      GlobalErrorHandler::reportError(ErrorSource::JSCallback, std::current_exception());
    }
  });
}

void AndroidDispatcher::enterJS(jsi::Runtime& runtime) {
  if (!_active)
    throw std::runtime_error("The Android host is detached from its runtime.");
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && &runtime == _runtime);
#endif
  ++_entryDepth;
}

void AndroidDispatcher::leaveJS(jsi::Runtime& runtime) noexcept {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && &runtime == _runtime && _entryDepth > 0);
#endif
  if (_entryDepth == 1)
    drainMicrotasks(runtime);
  --_entryDepth;
}

void AndroidDispatcher::invalidate() noexcept {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && _entryDepth == 0);
#endif
  _pending.clear();
  _runtime = nullptr;
}

void AndroidDispatcher::setActive(bool active) {
#ifdef NITRO_DEBUG
  assert(isOnDispatcher() && _entryDepth == 0);
#endif
  _active = active;
  if (active) {
    auto pending = std::move(_pending);
    _pending.clear();
    for (auto& task : pending)
      runAsync(std::move(task));
  }
}

void AndroidDispatcher::drainMicrotasks(jsi::Runtime& runtime) noexcept {
  for (int attempt = 0; attempt < 255; ++attempt) {
    try {
      if (runtime.drainMicrotasks())
        return;
    } catch (...) {
      GlobalErrorHandler::reportError(ErrorSource::Microtask, std::current_exception());
    }
  }
  auto error = std::make_exception_ptr(std::runtime_error("Stopped draining microtasks after 255 attempts."));
  GlobalErrorHandler::reportError(ErrorSource::Microtask, error);
}
} // namespace margelo::nitro::runtime
