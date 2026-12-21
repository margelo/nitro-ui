#include <hermes/hermes.h>
#include <jsi/jsi.h>
#include <fstream>
#include <iostream>
#include <sstream>

int main(int argc, char** argv) {
  auto config = ::hermes::vm::RuntimeConfig::Builder()
                    .withES6BlockScoping(true)
                    .withES6Proxy(true)
                    .withEnableGenerator(true)
                    .withEnableAsyncGenerators(true)
                    .withIntl(true)
                    .withMicrotaskQueue(true)
                    .build();
  auto runtime = facebook::hermes::makeHermesRuntime(config);
  try {
    for (int i = 1; i < argc; ++i) {
      std::ifstream input(argv[i], std::ios::binary);
      if (!input) {
        std::cerr << "Could not open " << argv[i] << '\n';
        return 2;
      }
      std::ostringstream bytes;
      bytes << input.rdbuf();
      auto code = bytes.str();
      auto buffer = std::make_shared<facebook::jsi::StringBuffer>(code);
      auto result = runtime->evaluateJavaScript(buffer, argv[i]);
      // Both native evaluateFile paths stringify the result and leave the dispatcher after each file.
      auto value = result.toString(*runtime);
      value.utf8(*runtime);
      runtime->drainMicrotasks();
    }
    auto inspect = std::make_shared<facebook::jsi::StringBuffer>("JSON.stringify(globalThis.order)");
    auto order = runtime->evaluateJavaScript(inspect, "inspect.js");
    auto text = order.toString(*runtime);
    std::cout << text.utf8(*runtime) << '\n';
  } catch (const facebook::jsi::JSError& error) {
    std::cout << error.getMessage() << '\n';
    return 1;
  }
}
