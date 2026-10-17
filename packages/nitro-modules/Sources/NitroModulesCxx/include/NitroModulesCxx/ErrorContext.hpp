#pragma once

#include <NitroModulesCxx/StackTrace.hpp>
#include <memory>
#include <optional>
#include <string>
#include <vector>

namespace facebook::jsi {
class Runtime;
}

namespace margelo::nitro {

/** Immutable stack segments, ordered from the failure toward its callers. */
struct ErrorStackSegment final {
  enum class Kind { Native, JavaScript, Boundary };
  Kind kind;
  std::optional<StackTrace> native;
  std::vector<std::string> javaScript;
  std::string label;
};

/**
 * The causal stack at a language boundary. Contains no JSI handles and can be
 * retained by errors and promises after their originating runtime is destroyed.
 */
class ErrorContext final {
public:
  static std::shared_ptr<const ErrorContext> current();
  static std::shared_ptr<const ErrorContext> captureAsync();
  static std::shared_ptr<const ErrorContext> captureObservation();

  std::vector<ErrorStackSegment> withNativeStack(const StackTrace& stack) const;
  const std::vector<ErrorStackSegment>& getSegments() const;

private:
  friend class ErrorContextScope;
  friend class NativeCallScope;
  friend class JavaScriptCallScope;
  std::optional<StackTrace> _nativeBoundary;
  std::vector<std::string> _javaScriptBoundary;
  std::vector<ErrorStackSegment> _segments;
  bool _javaScriptComplete = true;
  bool _inJavaScript = false;
  bool _asynchronous = false;
  const void* _runtimeIdentity = nullptr;
};

/** Restore a captured context; async scopes establish a new native stack boundary. */
class ErrorContextScope {
public:
  explicit ErrorContextScope(std::shared_ptr<const ErrorContext> context, bool asynchronous = false);
  ~ErrorContextScope();
  ErrorContextScope(const ErrorContextScope&) = delete;
  ErrorContextScope& operator=(const ErrorContextScope&) = delete;

protected:
  ErrorContextScope();
  void set(std::shared_ptr<const ErrorContext> context);

private:
  std::shared_ptr<const ErrorContext> _previous;
};

/** Records JS -> native entry, including nested entries through callbacks. */
class NativeCallScope final : public ErrorContextScope {
public:
  explicit NativeCallScope(facebook::jsi::Runtime& runtime);
};

/** Records native -> JS entry without including the JS interpreter's C++ frames. */
class JavaScriptCallScope final : public ErrorContextScope {
public:
  explicit JavaScriptCallScope(facebook::jsi::Runtime& runtime);
};

std::vector<ErrorStackSegment> getErrorStack(const StackTrace& stack, const std::shared_ptr<const ErrorContext>& context,
                                             const std::shared_ptr<const ErrorContext>& observation = nullptr);
std::string formatErrorStack(const std::string& name, const std::string& message, const std::vector<ErrorStackSegment>& segments);

} // namespace margelo::nitro
