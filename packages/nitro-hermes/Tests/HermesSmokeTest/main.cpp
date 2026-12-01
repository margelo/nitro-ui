#include <hermes/hermes.h>
#include <iostream>
#include <stdexcept>

int main() {
  try {
    auto config = hermes::vm::RuntimeConfig::Builder().withMicrotaskQueue(true).build();
    auto runtime = facebook::hermes::makeHermesRuntime(config);
    auto result = runtime->evaluateJavaScript(
        std::make_shared<facebook::jsi::StringBuffer>(R"(
          (() => {
            if (Intl.NumberFormat('en-US').format(1234) !== '1,234')
              throw new Error('Intl failed');
            if (Array.from(new Set([1, 2, 2])).length !== 2)
              throw new Error('Collections failed');
            globalThis.promiseResult = 0;
            Promise.resolve(42).then(value => { globalThis.promiseResult = value; });
            return 6 * 7;
          })()
        )"), "smoke-test.js");
    runtime->drainMicrotasks();
    if (result.asNumber() != 42 || runtime->global().getProperty(*runtime, "promiseResult").asNumber() != 42)
      throw std::runtime_error("JavaScript evaluation or microtasks failed");

    bool caught = false;
    try {
      runtime->evaluateJavaScript(
          std::make_shared<facebook::jsi::StringBuffer>("throw new Error('expected')"), "error.js");
    } catch (const facebook::jsi::JSError&) {
      caught = true;
    }
    if (!caught)
      throw std::runtime_error("JavaScript exception did not cross the JSI boundary");
    std::cout << "Hermes smoke test passed: evaluation, Intl, collections, promises, exceptions.\n";
    return 0;
  } catch (const std::exception& error) {
    std::cerr << error.what() << '\n';
    return 1;
  }
}
