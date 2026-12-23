#include <hermes/hermes.h>

#include <cstdio>
#include <cstdlib>
#include <memory>
#include <sstream>
#include <string>

namespace jsi = facebook::jsi;
namespace h = facebook::hermes;
using Config = hermes::vm::RuntimeConfig;

Config makeConfig(bool automatic) {
  auto builder = Config::Builder();
  builder.withES6BlockScoping(true);
  builder.withES6Proxy(true);
  builder.withEnableGenerator(true);
  builder.withEnableAsyncGenerators(true);
  builder.withIntl(true);
  builder.withMicrotaskQueue(true);
  if (automatic) builder.withEnableSampleProfiling(true);
  return builder.build();
}

void runWorkload(h::HermesRuntime& runtime, const char* name) {
  std::string source = "(function ";
  source += name;
  source += R"(() {
    let total = 0;
    for (let i = 0; i < 5000000; i++) total += i;
    return total;
  })())";
  auto buffer = std::make_shared<jsi::StringBuffer>(source);
  auto value = runtime.evaluateJavaScript(buffer, name);
  if (value.asNumber() != 12499997500000.0) std::abort();
}

void record(h::IHermesRootAPI& api, h::HermesRuntime& runtime, const char* name) {
  api.enableSamplingProfiler(1000);
  runWorkload(runtime, name);

  // Match the order of operations in TraceSift's ProfilerLinkCore.
  std::ostringstream stream;
  api.dumpSampledTraceToStream(stream);
  api.disableSamplingProfiler();

  auto trace = stream.str();
  bool first = trace.find("firstWorkload") != std::string::npos;
  bool second = trace.find("secondWorkload") != std::string::npos;
  std::printf("Recorded %s. Trace contains firstWorkload=%d secondWorkload=%d\n", name, first, second);
}

void scenario(bool automatic) {
  const char* mode = automatic ? "Register both on creation" : "Register the app runtime on demand";
  std::puts(mode);
  auto* base = h::makeHermesRootAPI();
  auto* api = jsi::castInterface<h::IHermesRootAPI>(base);
  auto config = makeConfig(automatic);
  auto app = h::makeHermesRuntime(config);
  auto background = h::makeHermesRuntime(config);

  if (automatic == false) app->registerForProfiling();
  record(*api, *app, "firstWorkload");
  background.reset();
  record(*api, *app, "secondWorkload");
  if (automatic == false) app->unregisterForProfiling();
}

int main() {
  std::puts("Each trace should contain only the workload recorded in that run.");
  scenario(true);
  scenario(false);
}
