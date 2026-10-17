#pragma once

#include <NitroModulesCxx/ErrorContext.hpp>
#include <NitroModulesCxx/StackTrace.hpp>
#include <exception>
#include <functional>
#include <memory>
#include <string>

namespace margelo::nitro {

/**
 * An error with a construction stack and an optional original cause.
 * Copying or rethrowing an Error preserves its stack. std::exception_ptr remains
 * the transport type so arbitrary C++ exception types keep their original value.
 */
class Error : public std::exception {
public:
  explicit Error(std::string message, std::exception_ptr cause = nullptr, std::string name = "Error");

  /**
   * Adapts a foreign error without formatting its message until it is read.
   * The provider must be safe to call from any thread that consumes this error.
   */
  Error(std::function<std::string()> message, std::string name, StackTrace stack, std::exception_ptr cause = nullptr);

  const std::string& getMessage() const;
  const std::string& getName() const;
  const StackTrace& getStackTrace() const;
  const std::shared_ptr<const ErrorContext>& getContext() const;
  const std::exception_ptr& getCause() const;
  const char* what() const noexcept override;

private:
  struct State;
  std::shared_ptr<State> _state;
};

} // namespace margelo::nitro
