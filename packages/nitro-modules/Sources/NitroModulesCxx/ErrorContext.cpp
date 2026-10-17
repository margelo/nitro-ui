#include <NitroModulesCxx/ErrorContext.hpp>
#include <jsi/jsi.h>
#include <sstream>

namespace margelo::nitro {
namespace {
  thread_local std::shared_ptr<const ErrorContext> currentContext;
  thread_local bool capturingJavaScript = false;

  ErrorStackSegment boundary(std::string label) {
    return {ErrorStackSegment::Kind::Boundary, std::nullopt, {}, std::move(label)};
  }

  ErrorStackSegment native(const StackTrace& stack) {
    return {ErrorStackSegment::Kind::Native, stack, {}, {}};
  }

  struct JavaScriptSnapshot {
    std::vector<std::string> frames;
    bool complete = true;
  };

  JavaScriptSnapshot captureJavaScript(facebook::jsi::Runtime& runtime) {
    using namespace facebook;
    JavaScriptSnapshot snapshot;
    if (capturingJavaScript) {
      snapshot.complete = false;
      return snapshot;
    }
    struct CaptureGuard {
      CaptureGuard() {
        capturingJavaScript = true;
      }
      ~CaptureGuard() {
        capturingJavaScript = false;
      }
    } guard;
    try {
      auto error = runtime.createError(jsi::String::createFromAscii(runtime, "")).getObject(runtime);
      auto stack = error.getProperty(runtime, "stack");
      if (!stack.isString()) {
        snapshot.complete = false;
        return snapshot;
      }
      std::istringstream lines(stack.getString(runtime).utf8(runtime));
      std::string line;
      bool first = true;
      bool firstFrame = true;
      while (std::getline(lines, line)) {
        if (!line.empty() && line.back() == '\r') {
          line.pop_back();
        }
        // Preserve Hermes' bytecode locations and truncation notices verbatim.
        if (first && line.find("at ") == std::string::npos) {
          first = false;
          continue;
        }
        first = false;
        if (line.find("... skipping") != std::string::npos) {
          snapshot.complete = false;
        }
        // Replace only the current host-call placeholder. Preserve native builtins
        // and other uninstrumented host functions farther down the JS stack.
        bool currentHost = firstFrame && (line.ends_with("(native)") || line.ends_with("[native code]"));
        firstFrame = false;
        if (currentHost) {
          continue;
        }
        if (!line.empty()) {
          snapshot.frames.push_back(std::move(line));
        }
      }
    } catch (...) {
      // A custom stack formatter/getter must not make a successful native call fail.
      snapshot.complete = false;
    }
    return snapshot;
  }

  void append(std::vector<ErrorStackSegment>& target, const std::vector<ErrorStackSegment>& source) {
    constexpr size_t maxSegments = 64;
    for (const auto& segment : source) {
      if (target.size() >= maxSegments) {
        target.push_back(boundary("earlier stack segments omitted"));
        break;
      }
      target.push_back(segment);
    }
  }
} // namespace

std::shared_ptr<const ErrorContext> ErrorContext::current() {
  return currentContext;
}

std::vector<ErrorStackSegment> ErrorContext::withNativeStack(const StackTrace& stack) const {
  std::vector<ErrorStackSegment> segments;
  auto prefix = _nativeBoundary ? stack.trimmedTo(*_nativeBoundary) : stack;
  if (!prefix.empty()) {
    segments.push_back(native(prefix));
  }
  append(segments, _segments);
  return segments;
}

const std::vector<ErrorStackSegment>& ErrorContext::getSegments() const {
  return _segments;
}

std::shared_ptr<const ErrorContext> ErrorContext::captureAsync() {
  auto parent = current();
  if (!parent) {
    return nullptr;
  }
  auto context = std::make_shared<ErrorContext>();
  context->_segments.push_back(boundary("async native task scheduled at"));
  append(context->_segments, parent->withNativeStack(StackTrace::capture(StackTrace::Origin::Bridge, 1)));
  context->_asynchronous = true;
  return context;
}

std::shared_ptr<const ErrorContext> ErrorContext::captureObservation() {
  auto parent = current();
  if (!parent) {
    return nullptr;
  }
  auto context = std::make_shared<ErrorContext>();
  context->_segments.push_back(boundary("JS export (operation origin unavailable)"));
  append(context->_segments, parent->getSegments());
  context->_asynchronous = true;
  return context;
}

ErrorContextScope::ErrorContextScope() : _previous(currentContext) {}

ErrorContextScope::ErrorContextScope(std::shared_ptr<const ErrorContext> context, bool asynchronous) : ErrorContextScope() {
  if (context && asynchronous) {
    auto resumed = std::make_shared<ErrorContext>(*context);
    if (!context->_asynchronous) {
      resumed->_segments.insert(resumed->_segments.begin(), boundary("async native task resumed from"));
    }
    resumed->_nativeBoundary = StackTrace::capture(StackTrace::Origin::Bridge, 1);
    resumed->_javaScriptBoundary.clear();
    resumed->_inJavaScript = false;
    resumed->_asynchronous = true;
    context = std::move(resumed);
  }
  set(std::move(context));
}

void ErrorContextScope::set(std::shared_ptr<const ErrorContext> context) {
  currentContext = std::move(context);
}

ErrorContextScope::~ErrorContextScope() {
  currentContext = std::move(_previous);
}

NativeCallScope::NativeCallScope(facebook::jsi::Runtime& runtime) {
  if (capturingJavaScript) {
    return;
  }
  auto parent = ErrorContext::current();
  auto snapshot = captureJavaScript(runtime);
  auto context = std::make_shared<ErrorContext>();
  context->_nativeBoundary = StackTrace::capture(StackTrace::Origin::Bridge, 1);
  context->_javaScriptBoundary = snapshot.frames;
  context->_javaScriptComplete = snapshot.complete;
  context->_runtimeIdentity = &runtime;
  if (parent && parent->_inJavaScript && parent->_runtimeIdentity == &runtime && snapshot.complete && parent->_javaScriptComplete) {
    size_t count = snapshot.frames.size();
    size_t previous = parent->_javaScriptBoundary.size();
    while (count > 0 && previous > 0 && snapshot.frames[count - 1] == parent->_javaScriptBoundary[previous - 1]) {
      --count;
      --previous;
    }
    snapshot.frames.resize(count);
    if (previous == 0 && !snapshot.frames.empty() && snapshot.frames.back().ends_with("(native)")) {
      // The older host-call placeholder is represented by the parent's native segment.
      snapshot.frames.pop_back();
    }
  }
  context->_segments.push_back(boundary("JavaScript -> native"));
  if (!snapshot.complete) {
    context->_segments.push_back(boundary("JavaScript snapshot unavailable or truncated"));
  }
  if (!snapshot.frames.empty()) {
    context->_segments.push_back({ErrorStackSegment::Kind::JavaScript, std::nullopt, std::move(snapshot.frames), {}});
  }
  if (parent && parent->_inJavaScript) {
    append(context->_segments, parent->_segments);
  }
  set(std::move(context));
}

JavaScriptCallScope::JavaScriptCallScope(facebook::jsi::Runtime& runtime) {
  if (capturingJavaScript) {
    return;
  }
  auto parent = ErrorContext::current();
  if (!parent) {
    return;
  }
  auto context = std::make_shared<ErrorContext>();
  auto snapshot = captureJavaScript(runtime);
  context->_javaScriptBoundary = std::move(snapshot.frames);
  context->_javaScriptComplete = snapshot.complete;
  context->_runtimeIdentity = &runtime;
  context->_inJavaScript = true;
  context->_segments.push_back(boundary("native -> JavaScript"));
  append(context->_segments, parent->withNativeStack(StackTrace::capture(StackTrace::Origin::Bridge, 1)));
  set(std::move(context));
}

std::vector<ErrorStackSegment> getErrorStack(const StackTrace& stack, const std::shared_ptr<const ErrorContext>& context,
                                             const std::shared_ptr<const ErrorContext>& observation) {
  if (context) {
    return context->withNativeStack(stack);
  }
  std::vector<ErrorStackSegment> segments{native(stack)};
  if (observation) {
    segments.push_back(boundary("error constructed outside this context; observed at"));
    append(segments, observation->getSegments());
  }
  return segments;
}

std::string formatErrorStack(const std::string& name, const std::string& message, const std::vector<ErrorStackSegment>& segments) {
  std::string text = name;
  if (!message.empty()) {
    text += ": " + message;
  }
  for (const auto& segment : segments) {
    switch (segment.kind) {
      case ErrorStackSegment::Kind::Native:
        if (segment.native && !segment.native->empty()) {
          text += "\n" + segment.native->toString();
        }
        break;
      case ErrorStackSegment::Kind::JavaScript:
        for (const auto& frame : segment.javaScript) {
          text += "\n" + frame;
        }
        break;
      case ErrorStackSegment::Kind::Boundary:
        text += "\n    --- " + segment.label + " ---";
        break;
    }
  }
  return text;
}

} // namespace margelo::nitro
