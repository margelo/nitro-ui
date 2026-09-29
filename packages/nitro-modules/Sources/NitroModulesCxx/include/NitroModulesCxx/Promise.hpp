//
// Created by Marc Rousavy on 18.11.24.
//

#pragma once

#include <NitroModulesCxx/AssertPromiseState.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>
#include <NitroModulesCxx/ThreadPool.hpp>
#include <exception>
#include <future>
#include <jsi/jsi.h>
#include <memory>
#include <mutex>
#include <variant>

namespace margelo::nitro {

using namespace facebook;
  
template <typename TResult>
class Promise final {
public:
  using TError = std::exception_ptr;
  using TPending = std::monostate;
  using OnResolvedFunc = std::function<void(const TResult&)>;
  using OnRejectedFunc = std::function<void(const TError&)>;
  
public:
  void resolve(TResult&& result) const {
    std::unique_lock lock(_state->mutex);
    assert(std::holds_alternative<TPending>(_state->result) && "Promise<T> cannot be resolved/rejected twice!");
    _state->result = std::move(result);
    const TResult& resultCR = std::get<TResult>(_state->result);
    lock.release();
    
    for (auto&& listener : _state->onResolvedListeners) {
      listener(resultCR);
    }
  }
  void reject(TError&& error) const {
    std::unique_lock lock(_state->mutex);
    assert(std::holds_alternative<TPending>(_state->result) && "Promise<T> cannot be resolved/rejected twice!");
    _state->result = std::move(error);
    const TError& errorCR = std::get<TError>(_state->result);
    lock.release();
    
    for (auto&& listener : _state->onRejectedListeners) {
      listener(errorCR);
    }
  }
  
public:
  void addOnResolvedListener(OnResolvedFunc&& onResolved) const {
    std::unique_lock lock(_state->mutex);
    if (std::holds_alternative<TPending>(_state->result)) {
      // It's still pending - add listener for later
      _state->onResolvedListeners.push_back(std::move(onResolved));
    } else if (std::holds_alternative<TResult>(_state->result)) {
      // It's already resolved - call listener now
      const TResult& result = std::get<TResult>(_state->result);
      lock.release();
      onResolved(result);
    } else {
      // It's already rejected - we can just drop the listener.
    }
  }
  void addOnRejectedListener(OnRejectedFunc&& onRejected) const {
    std::unique_lock lock(_state->mutex);
    if (std::holds_alternative<TPending>(_state->result)) {
      // It's still pending - add listener for later
      _state->onRejectedListeners.push_back(std::move(onRejected));
    } else if (std::holds_alternative<TError>(_state->result)) {
      // It's already rejected - call listener now
      const TError& error = std::get<TError>(_state->result);
      lock.release();
      onRejected(error);
    } else {
      // It's already resolved - we can just drop the listener.
    }
  }
  
  
public:
  [[nodiscard]]
  bool isPending() const {
    std::unique_lock lock(_state->mutex);
    return std::holds_alternative<TPending>(_state->result);
  }
  [[nodiscard]]
  const TResult* getResultOrNull() const {
    std::unique_lock lock(_state->mutex);
    return std::get_if<TResult>(_state->result);
  }
  [[nodiscard]]
  const TError* getErrorOrNull() const {
    std::unique_lock lock(_state->mutex);
    return std::get_if<TError>(_state->result);
  }
  
  
  struct State {
    std::mutex mutex;
    std::variant<TPending, TResult, TError> result;
    std::vector<OnResolvedFunc> onResolvedListeners;
    std::vector<OnRejectedFunc> onRejectedListeners;
    State(): mutex(), result(std::monostate()), onResolvedListeners(), onRejectedListeners() {}
  };
  std::shared_ptr<State> _state;
};
  
  
template <>
class Promise<void> final {
public:
  using TError = std::exception_ptr;
  using OnResolvedFunc = std::function<void()>;
  using OnRejectedFunc = std::function<void(const TError&)>;
  
public:
  void resolve() const;
  void reject(TError&& error) const;
  
public:
  void addOnResolvedListener(OnResolvedFunc&& onResolved) const;
  void addOnRejectedListener(OnRejectedFunc&& onRejected) const;
  
public:
  [[nodiscard]]
  bool isPending() const;
  [[nodiscard]]
  bool isResolved() const;
  [[nodiscard]]
  const TError* getErrorOrNull() const;
  
  struct State {
    std::mutex mutex;
    bool isResolved;
    TError error;
    std::vector<OnResolvedFunc> onResolvedListeners;
    std::vector<OnRejectedFunc> onRejectedListeners;
    State(): mutex(), isResolved(false), error(nullptr), onResolvedListeners(), onRejectedListeners() {}
  };
  std::shared_ptr<State> _state;
};

} // namespace margelo::nitro
