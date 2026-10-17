//
//  RuntimeError.hpp
//  NitroModules
//
//  Created by Marc Rousavy on 19.11.24.
//

#pragma once

#include <NitroModulesCxx/Error.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>
#include <exception>
#include <functional>
#include <memory>
#include <string>

namespace margelo::nitro {

using SwiftErrorMessage = std::function<std::string(void* NON_NULL)>;
using SwiftErrorRelease = void (*NON_NULL)(void* NON_NULL);

/** Holds an arbitrary Swift.Error without converting or replacing its value. */
class SwiftError final : public Error {
public:
  SwiftError(std::shared_ptr<void> original, SwiftErrorMessage message, std::string name, std::exception_ptr cause)
      : Error([original, message = std::move(message)] { return message(original.get()); }, std::move(name),
              StackTrace::capture(StackTrace::Origin::Bridge), std::move(cause)),
        _original(std::move(original)) {}

  void* NON_NULL getOriginal() const {
    return _original.get();
  }

private:
  std::shared_ptr<void> _original;
};

static inline std::exception_ptr makeSwiftException(void* NON_NULL original, SwiftErrorRelease release, SwiftErrorMessage message,
                                                    const std::string& name, std::exception_ptr cause = nullptr) {
  std::shared_ptr<void> owner(original, release);
  return std::make_exception_ptr(SwiftError(std::move(owner), std::move(message), name, std::move(cause)));
}

/** The pointer is borrowed for the lifetime of exception. */
static inline void* NULLABLE getSwiftError(const std::exception_ptr& exception) {
  if (exception == nullptr) {
    return nullptr;
  }
  try {
    std::rethrow_exception(exception);
  } catch (const SwiftError& error) {
    return error.getOriginal();
  } catch (...) {
    return nullptr;
  }
}

static inline std::exception_ptr makeException(const std::string& message, std::exception_ptr cause = nullptr) {
  return std::make_exception_ptr(Error(message, std::move(cause)));
}

static inline std::string getExceptionMessage(const std::exception_ptr& exception) {
  if (exception == nullptr) [[unlikely]] {
    throw std::runtime_error("Cannot get error message of a nullptr exception_ptr!");
  }

  try {
    std::rethrow_exception(exception);
  } catch (const Error& error) {
    return error.getMessage();
  } catch (const std::exception& error) {
    return error.what();
  } catch (...) {
    std::string errorName = TypeInfo::getCurrentExceptionName();
    return "Unknown " + errorName + " exception";
  }
}

static inline std::string getExceptionName(const std::exception_ptr& exception) {
  if (exception == nullptr) [[unlikely]] {
    throw std::runtime_error("Cannot get error name of a nullptr exception_ptr!");
  }
  try {
    std::rethrow_exception(exception);
  } catch (const Error& error) {
    return error.getName();
  } catch (...) {
    return TypeInfo::getCurrentExceptionName();
  }
}

static inline StackTrace getExceptionStackTrace(const std::exception_ptr& exception) {
  if (exception == nullptr) [[unlikely]] {
    throw std::runtime_error("Cannot get stack trace of a nullptr exception_ptr!");
  }
  try {
    std::rethrow_exception(exception);
  } catch (const Error& error) {
    return error.getStackTrace();
  } catch (...) {
    return StackTrace::capture(StackTrace::Origin::Bridge);
  }
}

static inline std::string getExceptionStackString(const std::exception_ptr& exception, const StackTrace& stack) {
  std::shared_ptr<const ErrorContext> context;
  if (exception != nullptr) {
    try {
      std::rethrow_exception(exception);
    } catch (const Error& error) {
      context = error.getContext();
    } catch (...) {
    }
  }
  return formatErrorStack(getExceptionName(exception), getExceptionMessage(exception), getErrorStack(stack, context));
}

static inline std::exception_ptr getExceptionCause(const std::exception_ptr& exception) {
  if (exception == nullptr) {
    return nullptr;
  }
  try {
    std::rethrow_exception(exception);
  } catch (const Error& error) {
    if (error.getCause()) {
      return error.getCause();
    }
    if (auto nested = dynamic_cast<const std::nested_exception*>(&error)) {
      return nested->nested_ptr();
    }
    return nullptr;
  } catch (const std::nested_exception& error) {
    return error.nested_ptr();
  } catch (...) {
    return nullptr;
  }
}

static inline bool hasException(const std::exception_ptr& exception) {
  return exception != nullptr;
}

} // namespace margelo::nitro
