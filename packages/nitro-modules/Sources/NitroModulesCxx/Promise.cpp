//
//  Promise.cpp
//  NitroModules
//
//  Created by Marc Rousavy on 18.11.24.
//

#include <NitroModulesCxx/Promise.hpp>

namespace margelo::nitro {
  
  Promise<void>::Promise(): _state(std::make_shared<State>()) { }

  Promise<void>::State::~State() {
    if (!isResolved && !error) {
      Logger::log(LogLevel::Warning, "Promise", "Promise<void> was destroyed while it's still pending - it's now dangling!");
    }
  }

  void Promise<void>::resolve() const {
    std::vector<OnResolvedFunc> listeners;
    std::vector<OnRejectedFunc> dropped;
    {
      std::unique_lock lock(_state->mutex);
      assert(!_state->isResolved && "Promise<void> cannot be resolved twice!");
      assert(!_state->error && "Promise<void> cannot be resolved when it already has been rejected!");
      _state->isResolved = true;
      listeners = std::move(_state->onResolvedListeners);
      dropped = std::move(_state->onRejectedListeners);
    }
    for (auto&& onResolved : listeners) {
      onResolved();
    }
  }
  
  void Promise<void>::reject(TError&& error) const {
    std::vector<OnRejectedFunc> listeners;
    std::vector<OnResolvedFunc> dropped;
    const TError* errorPtr;
    {
      std::unique_lock lock(_state->mutex);
      assert(!_state->error && "Promise<void> cannot be rejected twice!");
      assert(!_state->isResolved && "Promise<void> cannot be reject when it already has been resolved!");
      _state->error = std::move(error);
      listeners = std::move(_state->onRejectedListeners);
      dropped = std::move(_state->onResolvedListeners);
      errorPtr = &_state->error;
    }
    
    for (auto&& onRejected : listeners) {
      onRejected(*errorPtr);
    }
  }
  
void Promise<void>::addOnResolvedListener(OnResolvedFunc onResolved) const {
  std::unique_lock lock(_state->mutex);
  if (_state->isResolved) {
    // It's already resolved - call callback now
    lock.unlock();
    onResolved();
  } else if (_state->error) {
    // It's already rejected - just drop the callback and ignore.
  } else {
    // It's pending - let's queue the callback for later
    _state->onResolvedListeners.push_back(std::move(onResolved));
  }
}
  
void Promise<void>::addOnRejectedListener(OnRejectedFunc onRejected) const {
  std::unique_lock lock(_state->mutex);
  if (_state->error) {
    // It's already rejected - call callback now
    lock.unlock();
    onRejected(_state->error);
  } else if (_state->isResolved) {
    // It's already rejected - just drop the callback and ignore.
  } else {
    // It's pending - let's queue the callback for later
    _state->onRejectedListeners.push_back(std::move(onRejected));
  }
}

[[nodiscard]]
bool Promise<void>::isPending() const {
  std::unique_lock lock(_state->mutex);
  return !_state->isResolved && !_state->error;
}

[[nodiscard]]
bool Promise<void>::isResolved() const {
  std::unique_lock lock(_state->mutex);
  return _state->isResolved;
}

[[nodiscard]]
const Promise<void>::TError* Promise<void>::getErrorOrNull() const {
  std::unique_lock lock(_state->mutex);
  if (_state->error) {
    return &(_state->error);
  } else {
    return nullptr;
  }
}

} // namespace margelo::nitro
