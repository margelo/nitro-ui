#include <ReactNitroRuntimeSupportCxx/JSRuntimeContext.hpp>
#include <NitroModulesCxx/GlobalErrorHandler.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <cassert>
#include <stdexcept>
#include <thread>

namespace react_nitro {

struct JSRuntimeContext::State {
  facebook::jsi::Runtime* runtime;
  const std::thread::id threadId = std::this_thread::get_id();
  size_t entryDepth = 0;
  bool isDraining = false;
};

thread_local std::vector<std::shared_ptr<JSRuntimeContext::State>> JSRuntimeContext::_entries;

JSRuntimeContext::JSRuntimeContext(facebook::jsi::Runtime& runtime) : _state(std::make_shared<State>(&runtime)) {}
JSRuntimeContext::JSRuntimeContext(std::shared_ptr<State> state) : _state(std::move(state)) {}

margelo::nitro::Result<JSRuntimeContext> JSRuntimeContext::captureCurrent() noexcept {
  try {
    if (_entries.empty()) {
      throw std::runtime_error("Cannot capture a JS runtime context outside a JS entry.");
    }
    return margelo::nitro::Result<JSRuntimeContext>::withValue(JSRuntimeContext(_entries.back()));
  } catch (...) {
    return margelo::nitro::Result<JSRuntimeContext>::withError(std::current_exception());
  }
}

margelo::nitro::Result<void> JSRuntimeContext::enter() const noexcept {
  try {
#ifdef NITRO_DEBUG
    assert(_state->threadId == std::this_thread::get_id() && "JS entries must run on the runtime's thread!");
#endif
    if (_state->runtime == nullptr) {
      throw std::runtime_error("Cannot enter a JS runtime that has been destroyed.");
    }
    _entries.push_back(_state);
    ++_state->entryDepth;
    return margelo::nitro::Result<void>::withValue();
  } catch (...) {
    return margelo::nitro::Result<void>::withError(std::current_exception());
  }
}

void JSRuntimeContext::leave() const noexcept {
#ifdef NITRO_DEBUG
  assert(_state->threadId == std::this_thread::get_id() && "JS entries must leave on the runtime's thread!");
  assert(!_entries.empty() && _entries.back() == _state && "JS entries must leave in reverse order!");
  assert(_state->entryDepth > 0 && "Cannot leave a JS runtime without entering it!");
#endif
  // Keep this context active while draining: jobs can register more callbacks
  // or enter JS again. Those nested entries must not start another checkpoint.
  if (_state->entryDepth == 1 && !_state->isDraining) {
    _state->isDraining = true;
    drainMicrotasks();
    _state->isDraining = false;
  }
  --_state->entryDepth;
  _entries.pop_back();
}

bool JSRuntimeContext::isValid() const noexcept {
#ifdef NITRO_DEBUG
  assert(_state->threadId == std::this_thread::get_id() && "Check runtime validity on its thread!");
#endif
  return _state->runtime != nullptr;
}

void JSRuntimeContext::invalidate() const noexcept {
#ifdef NITRO_DEBUG
  assert(_state->threadId == std::this_thread::get_id() && "Destroy a runtime on its thread!");
  assert(_state->entryDepth == 0 && "Cannot destroy a runtime while it is executing JS!");
#endif
  _state->runtime = nullptr;
}

void JSRuntimeContext::drainMicrotasks() const noexcept {
  constexpr int maxDrainAttempts = 255;
  for (int attempt = 0; attempt < maxDrainAttempts; ++attempt) {
    try {
      if (_state->runtime->drainMicrotasks()) {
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
