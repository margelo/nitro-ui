#include <NitroModulesCxx/Error.hpp>
#include <NitroModulesCxx/JSICache.hpp>
#include <NitroModulesCxx/JSIConverter+Exception.hpp>
#include <NitroModulesCxx/JSIException.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>
#include <NitroModulesCxx/StackTrace.hpp>
#include <algorithm>
#include <mutex>
#include <sstream>
#include <vector>

namespace margelo::nitro {
namespace {

  class NativeExceptionState final : public jsi::NativeState {
  public:
    explicit NativeExceptionState(std::exception_ptr exception) : exception(std::move(exception)) {}
    std::exception_ptr exception;
  };

  // This payload is never installed as NativeState on its own JS value: doing so
  // would create a JS -> native -> JS reference cycle that the GC cannot collect.
  class JSException final : public std::exception {
  public:
    JSException(jsi::Runtime& runtime, const jsi::Value& value)
        : runtime(&runtime), value(JSICache::getOrCreateCache(runtime).makeShared(jsi::Value(runtime, value))) {
      bool hasMessage = false;
      bool hasStack = false;
      if (value.isObject()) {
        jsi::Object object = value.getObject(runtime);
        auto readString = [&](const char* property, std::string& target) {
          try {
            jsi::Value propertyValue = object.getProperty(runtime, property);
            if (propertyValue.isString()) {
              target = propertyValue.getString(runtime).utf8(runtime);
              return true;
            }
          } catch (const jsi::JSIException&) {
            // A throwing getter must not replace the original thrown value.
          }
          return false;
        };
        // Read ordinary error fields once, including empty strings that JSError
        // treats as missing. Keep a diagnostic fallback for arbitrary thrown values.
        hasMessage = readString("message", message);
        hasStack = readString("stack", stack);
        readString("name", name);
      }
      if (!hasMessage || !hasStack) {
        jsi::JSError error(runtime, jsi::Value(runtime, value));
        if (!hasMessage) {
          message = error.getMessage();
        }
        if (!hasStack) {
          stack = error.getStack();
        }
      }
    }

    const char* what() const noexcept override {
      return message.c_str();
    }

    const jsi::Runtime* runtime;
    BorrowingReference<jsi::Value> value;
    std::string message;
    std::string name = "Error";
    std::string stack;
  };

  void defineProperty(jsi::Runtime& runtime, const jsi::Object& object, const char* name, jsi::Value value) {
    CommonGlobals::Object::defineProperty(
        runtime, object, name,
        PlainPropertyDescriptor{.configurable = true, .enumerable = false, .value = std::move(value), .writable = true});
  }

  jsi::Value toJSI(jsi::Runtime& runtime, const std::exception_ptr& exception, std::vector<std::exception_ptr>& ancestors);

  struct ErrorDisplay final {
    std::string name;
    std::string message;
    std::vector<ErrorStackSegment> segments;
    std::once_flag formatted;
    std::string text;

    const std::string& stack() {
      std::call_once(formatted, [this] { text = formatErrorStack(name, message, segments); });
      return text;
    }
  };

  std::string hexAddress(uintptr_t address) {
    std::ostringstream stream;
    stream << "0x" << std::hex << address;
    return stream.str();
  }

  jsi::Array stackFramesToJSI(jsi::Runtime& runtime, const std::vector<ErrorStackSegment>& segments) {
    std::vector<jsi::Object> frames;
    for (const auto& segment : segments) {
      if (segment.kind == ErrorStackSegment::Kind::Native && segment.native) {
        for (const auto& frame : segment.native->getFrames()) {
          jsi::Object object(runtime);
          auto string = [&](const char* key, const std::string& value) {
            object.setProperty(runtime, key, jsi::String::createFromUtf8(runtime, value));
          };
          string("kind", "native");
          string("origin", segment.native->getOrigin() == StackTrace::Origin::Construction ? "construction" : "bridge");
          string("programCounter", hexAddress(frame.programCounter));
          string("symbolicationAddress", hexAddress(frame.symbolicationAddress));
          string("imageLoadAddress", hexAddress(frame.imageLoadAddress));
          string("imageOffset", hexAddress(frame.imageOffset));
          string("symbolOffset", hexAddress(frame.symbolOffset));
          string("imagePath", frame.imagePath);
          string("imageName", frame.imageName);
          string("imageUUID", frame.imageUUID);
          string("symbol", frame.symbol);
          frames.push_back(std::move(object));
        }
      } else if (segment.kind == ErrorStackSegment::Kind::JavaScript) {
        for (const auto& line : segment.javaScript) {
          jsi::Object object(runtime);
          object.setProperty(runtime, "kind", jsi::String::createFromAscii(runtime, "javascript"));
          object.setProperty(runtime, "text", jsi::String::createFromUtf8(runtime, line));
          frames.push_back(std::move(object));
        }
      } else if (segment.kind == ErrorStackSegment::Kind::Boundary) {
        jsi::Object object(runtime);
        object.setProperty(runtime, "kind", jsi::String::createFromAscii(runtime, "boundary"));
        object.setProperty(runtime, "label", jsi::String::createFromUtf8(runtime, segment.label));
        frames.push_back(std::move(object));
      }
    }
    jsi::Array array(runtime, frames.size());
    for (size_t index = 0; index < frames.size(); ++index) {
      array.setValueAtIndex(runtime, index, std::move(frames[index]));
    }
    return array;
  }

  jsi::Value createNativeError(jsi::Runtime& runtime, const std::exception_ptr& exception, const std::string& message,
                               const std::string& name, const StackTrace& stack, const std::exception_ptr& cause,
                               const std::shared_ptr<const ErrorContext>& context, std::vector<std::exception_ptr>& ancestors) {
    jsi::Object object = runtime.createError(jsi::String::createFromUtf8(runtime, message)).getObject(runtime);
    object.setNativeState(runtime, std::make_shared<NativeExceptionState>(exception));
    defineProperty(runtime, object, "name", jsi::String::createFromUtf8(runtime, name));
    defineProperty(
        runtime, object, "stackOrigin",
        jsi::String::createFromAscii(runtime, stack.getOrigin() == StackTrace::Origin::Construction ? "construction" : "bridge"));
    auto display = std::make_shared<ErrorDisplay>();
    display->name = name;
    display->message = message;
    display->segments = getErrorStack(stack, context, ErrorContext::current());
    if (stack.getOrigin() == StackTrace::Origin::Bridge) {
      display->segments.insert(display->segments.begin(),
                               {ErrorStackSegment::Kind::Boundary, std::nullopt, {}, "native stack captured at bridge"});
    }
    auto getter =
        jsi::Function::createFromHostFunction(runtime, jsi::PropNameID::forAscii(runtime, "get stack"), 0,
                                              [display](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value*, size_t) -> jsi::Value {
                                                return jsi::String::createFromUtf8(runtime, display->stack());
                                              });
    auto setter = jsi::Function::createFromHostFunction(
        runtime, jsi::PropNameID::forAscii(runtime, "set stack"), 1,
        [](jsi::Runtime& runtime, const jsi::Value& receiver, const jsi::Value* arguments, size_t count) -> jsi::Value {
          defineProperty(runtime, receiver.asObject(runtime), "stack",
                         count == 0 ? jsi::Value::undefined() : jsi::Value(runtime, arguments[0]));
          return jsi::Value::undefined();
        });
    CommonGlobals::Object::defineProperty(
        runtime, object, "stack",
        ComputedPropertyDescriptor{.configurable = true, .enumerable = false, .get = std::move(getter), .set = std::move(setter)});
    auto framesGetter =
        jsi::Function::createFromHostFunction(runtime, jsi::PropNameID::forAscii(runtime, "get stackFrames"), 0,
                                              [display](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value*, size_t) -> jsi::Value {
                                                return stackFramesToJSI(runtime, display->segments);
                                              });
    CommonGlobals::Object::defineProperty(
        runtime, object, "stackFrames",
        ComputedReadonlyPropertyDescriptor{.configurable = true, .enumerable = false, .get = std::move(framesGetter)});

    constexpr size_t maxCauseDepth = 64;
    if (cause != nullptr && ancestors.size() < maxCauseDepth && std::find(ancestors.begin(), ancestors.end(), cause) == ancestors.end()) {
      defineProperty(runtime, object, "cause", toJSI(runtime, cause, ancestors));
    }
    return object;
  }

  jsi::Value toJSI(jsi::Runtime& runtime, const std::exception_ptr& exception, std::vector<std::exception_ptr>& ancestors) {
    ancestors.push_back(exception);
    try {
      std::rethrow_exception(exception);
    } catch (const JSException& error) {
      if (error.runtime == &runtime && error.value) {
        return jsi::Value(runtime, *error.value);
      }
      // JS objects cannot move between runtimes. Retain diagnostic text if their
      // runtime has ended or this native error is sent to a different runtime.
      jsi::Object object = runtime.createError(jsi::String::createFromUtf8(runtime, error.message)).getObject(runtime);
      defineProperty(runtime, object, "name", jsi::String::createFromUtf8(runtime, error.name));
      defineProperty(runtime, object, "stack", jsi::String::createFromUtf8(runtime, error.stack));
      return object;
    } catch (const jsi::JSError& error) {
      // Raw JSI errors are only valid in their own runtime. Callback boundaries
      // normalize them with captureJSIException before they escape into native code.
      return jsi::Value(runtime, error.value());
    } catch (const Error& error) {
      std::exception_ptr cause = error.getCause();
      if (cause == nullptr) {
        if (const auto* nested = dynamic_cast<const std::nested_exception*>(&error)) {
          cause = nested->nested_ptr();
        }
      }
      return createNativeError(runtime, exception, error.getMessage(), error.getName(), error.getStackTrace(), cause, error.getContext(),
                               ancestors);
    } catch (const std::exception& error) {
      std::exception_ptr cause;
      if (const auto* nested = dynamic_cast<const std::nested_exception*>(&error)) {
        cause = nested->nested_ptr();
      }
      return createNativeError(runtime, exception, error.what(), TypeInfo::getCurrentExceptionName(),
                               StackTrace::capture(StackTrace::Origin::Bridge), cause, ErrorContext::current(), ancestors);
    } catch (const std::nested_exception& error) {
      std::string name = TypeInfo::getCurrentExceptionName();
      return createNativeError(runtime, exception, "Unknown " + name + " error.", name, StackTrace::capture(StackTrace::Origin::Bridge),
                               error.nested_ptr(), ErrorContext::current(), ancestors);
    } catch (...) {
      std::string name = TypeInfo::getCurrentExceptionName();
      return createNativeError(runtime, exception, "Unknown " + name + " error.", name, StackTrace::capture(StackTrace::Origin::Bridge),
                               nullptr, ErrorContext::current(), ancestors);
    }
  }

} // namespace

std::exception_ptr JSIConverter<std::exception_ptr>::fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
  if (value.isObject()) {
    jsi::Object object = value.getObject(runtime);
    if (object.hasNativeState<NativeExceptionState>(runtime)) {
      return object.getNativeState<NativeExceptionState>(runtime)->exception;
    }
  }
  return std::make_exception_ptr(JSException(runtime, value));
}

jsi::Value JSIConverter<std::exception_ptr>::toJSI(jsi::Runtime& runtime, const std::exception_ptr& exception) {
  if (exception == nullptr) [[unlikely]] {
    throw std::runtime_error("Cannot convert a nullptr exception_ptr to a JS Error!");
  }
  std::vector<std::exception_ptr> ancestors;
  return margelo::nitro::toJSI(runtime, exception, ancestors);
}

std::exception_ptr captureJSIException(jsi::Runtime& runtime, const std::exception_ptr& exception) {
  if (exception == nullptr) {
    return exception;
  }
  try {
    std::rethrow_exception(exception);
  } catch (const jsi::JSError& error) {
    return JSIConverter<std::exception_ptr>::fromJSI(runtime, error.value());
  } catch (...) {
    return exception;
  }
}

[[noreturn]] void throwJSIException(jsi::Runtime& runtime, const std::exception_ptr& exception) {
  throw jsi::JSError(runtime, JSIConverter<std::exception_ptr>::toJSI(runtime, exception));
}

} // namespace margelo::nitro
