#include <NitroModulesCxx/Error.hpp>
#include <mutex>

namespace margelo::nitro {

struct Error::State final {
  State(std::string message, std::string name, StackTrace stack, std::exception_ptr cause)
      : message(std::move(message)), name(std::move(name)), stack(std::move(stack)), cause(std::move(cause)) {}

  std::string message;
  std::string name;
  StackTrace stack;
  std::shared_ptr<const ErrorContext> context = ErrorContext::current();
  std::exception_ptr cause;
  std::function<std::string()> messageProvider;
  std::once_flag describe;
};

Error::Error(std::string message, std::exception_ptr cause, std::string name)
    : _state(std::make_shared<State>(std::move(message), std::move(name), StackTrace::capture(StackTrace::Origin::Construction, 1),
                                     std::move(cause))) {}

Error::Error(std::function<std::string()> message, std::string name, StackTrace stack, std::exception_ptr cause)
    : _state(std::make_shared<State>("", std::move(name), std::move(stack), std::move(cause))) {
  _state->messageProvider = std::move(message);
}

const std::string& Error::getMessage() const {
  if (_state->messageProvider) {
    std::call_once(_state->describe, [this] { _state->message = _state->messageProvider(); });
  }
  return _state->message;
}

const std::string& Error::getName() const {
  return _state->name;
}

const StackTrace& Error::getStackTrace() const {
  return _state->stack;
}

const std::shared_ptr<const ErrorContext>& Error::getContext() const {
  return _state->context;
}

const std::exception_ptr& Error::getCause() const {
  return _state->cause;
}

const char* Error::what() const noexcept {
  try {
    return getMessage().c_str();
  } catch (...) {
    // std::exception::what() cannot propagate a failed foreign description.
    return "Could not describe native error";
  }
}

} // namespace margelo::nitro
