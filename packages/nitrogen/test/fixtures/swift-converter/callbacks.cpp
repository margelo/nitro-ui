#include "InteropTest-Swift-Cxx-Umbrella.hpp"
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <hermes/hermes.h>
#include <cassert>
#include <queue>

using namespace margelo::nitro;

namespace {

class QueuedDispatcher final : public Dispatcher {
public:
  void runSync(std::function<void()>&& function) override {
    bool previous = std::exchange(onDispatcher, true);
    function();
    onDispatcher = previous;
  }
  void runAsync(std::function<void()>&& function) override {
    queue.push(std::move(function));
  }
  bool isOnDispatcher() override {
    return onDispatcher;
  }
  void flush() {
    while (!queue.empty()) {
      auto function = std::move(queue.front());
      queue.pop();
      runSync(std::move(function));
    }
  }

  bool onDispatcher = true;
  std::queue<std::function<void()>> queue;
};

template <typename T>
T stringValue(const char* text) {
  return T(text);
}

std::string readString(const std::string& value) {
  return value;
}

std::string readString(const swift::String& value) {
  return SwiftConverter<std::string>::fromSwift(value);
}

template <typename R, typename Arg>
void checkCallModes(const Callback<R(const Arg&)>& callback, jsi::Runtime& runtime, QueuedDispatcher& dispatcher) {
  auto calls = [&] { return runtime.global().getProperty(runtime, "calls").asNumber(); };
  assert(readString(callback.callSync(stringValue<Arg>("sync"))) == "sync!");

  // Calling away from the JS context must enqueue work, including after a round trip.
  dispatcher.onDispatcher = false;
  double before = calls();
  auto pending = callback.callAsync(stringValue<Arg>("async"));
  assert(pending.isPending() && calls() == before && dispatcher.queue.size() == 1);
  dispatcher.flush();
  assert(pending.getResultOrNull() && readString(*pending.getResultOrNull()) == "async!");
  assert(calls() == before + 1);

  // This JS branch returns an object. A discarded result must never be decoded as a string.
  callback.callAndForget(stringValue<Arg>("forget"));
  assert(calls() == before + 1 && dispatcher.queue.size() == 1);
  dispatcher.flush();
  assert(calls() == before + 2);

  auto rejected = callback.callAsync(stringValue<Arg>("throw"));
  assert(rejected.isPending());
  dispatcher.flush();
  assert(rejected.getErrorOrNull());
  try {
    std::rethrow_exception(*rejected.getErrorOrNull());
  } catch (const jsi::JSError& error) {
    assert(std::string(error.what()).find("callback failure") != std::string::npos);
  }
  dispatcher.onDispatcher = true;
}

template <typename Function>
void checkExpiredDispatcher(Function&& function) {
  try {
    function();
    assert(false && "A converted callback must not keep its dispatcher alive");
  } catch (const std::runtime_error& error) {
    assert(std::string(error.what()).find("Dispatcher") != std::string::npos);
  }
}

} // namespace

void testJSCallbacks() {
  auto config = ::hermes::vm::RuntimeConfig::Builder().withMicrotaskQueue(true).build();
  auto runtime = facebook::hermes::makeHermesRuntime(config);
  auto function = runtime->evaluateJavaScript(std::make_shared<jsi::StringBuffer>(R"(
    globalThis.calls = 0;
    value => {
      ++globalThis.calls;
      if (value === 'throw') throw new Error('callback failure');
      if (value === 'forget') return {};
      return value + '!';
    }
  )"), "swift-callback-test.js").asObject(*runtime).asFunction(*runtime);
  BorrowingReference<jsi::Function> reference(new jsi::Function(std::move(function)));
  auto dispatcher = std::make_shared<QueuedDispatcher>();
  using CppCallback = Callback<std::string(const std::string&)>;
  using Converter = SwiftConverter<CppCallback>;
  using SwiftCallback = Converter::SwiftType;

  auto cpp = CppCallback::make(*runtime, BorrowingReference(reference), dispatcher);
  auto swift = Converter::toSwift(cpp);
  checkCallModes(swift, *runtime, *dispatcher);
  auto roundTrip = Converter::fromSwift(swift);
  checkCallModes(roundTrip, *runtime, *dispatcher);
  auto repeated = Converter::toSwift(Converter::fromSwift(Converter::toSwift(roundTrip)));
  checkCallModes(repeated, *runtime, *dispatcher);

  // Also start with a JS callback whose signature already uses Swift types.
  auto swiftSource = SwiftCallback::make(*runtime, BorrowingReference(reference), dispatcher);
  auto convertedCpp = Converter::fromSwift(swiftSource);
  checkCallModes(convertedCpp, *runtime, *dispatcher);

  // Rewrapping must share the original borrowed function's invalidation state.
  reference.destroy();
  auto invalidated = Converter::toSwift(roundTrip);
  auto invalidResult = invalidated.callAsync(swift::String("invalidated"));
  assert(invalidResult.isPending());
  dispatcher->flush();
  assert(invalidResult.getErrorOrNull());
  try {
    std::rethrow_exception(*invalidResult.getErrorOrNull());
  } catch (const std::runtime_error& error) {
    assert(std::string(error.what()).find("jsi::Function") != std::string::npos);
  }

  std::weak_ptr<Dispatcher> weakDispatcher = dispatcher;
  dispatcher.reset();
  assert(weakDispatcher.expired());
  // Conversion itself must work after expiry; invocation reports the destroyed dispatcher.
  auto expiredSwift = Converter::toSwift(convertedCpp);
  auto expiredCpp = Converter::fromSwift(repeated);
  checkExpiredDispatcher([&] { (void)expiredSwift.callAsync(swift::String("expired")); });
  checkExpiredDispatcher([&] { expiredCpp.callAndForget("expired"); });
}
