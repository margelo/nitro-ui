// Minimal host: one Hermes runtime configured like packages/nitro-ui-runtime, the native units
// first (as the runtime loads its static framework), then each .hbc file in order.
//
//   host [--global=NAME=value]... [--gc-occupancy=0.5] [--gc-init-heap-mb=32] [--gc-alloc-in-young=1]
//        [--gc-revert-at-tti=0] [file.hbc]...
#include <hermes/hermes.h>
#include <jsi/instrumentation.h>
#include <jsi/jsi.h>
#include <fstream>
#include <iostream>
#include <sstream>
#include <time.h>

using namespace facebook;

#ifdef NATIVE_UNIT
extern "C" SHUnit *sh_export_recon(void);
#endif
#ifdef NATIVE_APP
extern "C" SHUnit *sh_export_app(void);
#endif

static bool option(const std::string &arg, const char *name, std::string &value) {
  std::string prefix = std::string("--") + name + "=";
  if (arg.rfind(prefix, 0) != 0) return false;
  value = arg.substr(prefix.size());
  return true;
}

int main(int argc, char **argv) {
  auto gc = ::hermes::vm::GCConfig::Builder().withShouldRecordStats(true);
  std::string value;
  for (int i = 1; i < argc; i++) {
    if (option(argv[i], "gc-occupancy", value)) gc.withOccupancyTarget(std::stod(value));
    if (option(argv[i], "gc-init-heap-mb", value)) gc.withInitHeapSize(std::stoul(value) << 20);
    // With 0, a full young generation is handed to the old generation as it is instead of being collected,
    // until the first old generation collection, or HermesInternal.ttiReached() with --gc-revert-at-tti=1.
    if (option(argv[i], "gc-alloc-in-young", value)) gc.withAllocInYoung(value != "0");
    if (option(argv[i], "gc-revert-at-tti", value)) gc.withRevertToYGAtTTI(value != "0");
  }
  auto config = ::hermes::vm::RuntimeConfig::Builder()
                    .withGCConfig(gc.build())
                    .withES6BlockScoping(true)
                    .withES6Proxy(true)
                    .withEnableGenerator(true)
                    .withEnableAsyncGenerators(true)
                    .withMicrotaskQueue(true)
                    .build();
  auto runtime = facebook::hermes::makeHermesRuntime(config);
  auto print = jsi::Function::createFromHostFunction(
      *runtime, jsi::PropNameID::forAscii(*runtime, "print"), 1,
      [](jsi::Runtime &rt, const jsi::Value &, const jsi::Value *args, size_t count) {
        for (size_t i = 0; i < count; i++) std::cout << (i ? " " : "") << args[i].toString(rt).utf8(rt);
        std::cout << std::endl;
        return jsi::Value::undefined();
      });
  runtime->global().setProperty(*runtime, "print", print);
  auto gcStats = jsi::Function::createFromHostFunction(
      *runtime, jsi::PropNameID::forAscii(*runtime, "gcStats"), 0,
      [](jsi::Runtime &rt, const jsi::Value &, const jsi::Value *, size_t) {
        jsi::Object stats(rt);
        for (const auto &entry : rt.instrumentation().getHeapInfo(true))
          stats.setProperty(rt, entry.first.c_str(), static_cast<double>(entry.second));
        return jsi::Value(rt, stats);
      });
  runtime->global().setProperty(*runtime, "gcStats", gcStats);
  // CPU time of the JavaScript thread in ms. Unlike wall time it leaves out the time this thread waits for
  // a core on a busy machine, and the concurrent garbage collector's thread.
  auto threadCpuTime = jsi::Function::createFromHostFunction(
      *runtime, jsi::PropNameID::forAscii(*runtime, "threadCpuTime"), 0,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *, size_t) {
        timespec now;
        clock_gettime(CLOCK_THREAD_CPUTIME_ID, &now);
        return jsi::Value(now.tv_sec * 1e3 + now.tv_nsec / 1e6);
      });
  runtime->global().setProperty(*runtime, "threadCpuTime", threadCpuTime);
  // CPU time of the whole process in ms: the JavaScript thread plus the garbage collector's thread.
  auto processCpuTime = jsi::Function::createFromHostFunction(
      *runtime, jsi::PropNameID::forAscii(*runtime, "processCpuTime"), 0,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *, size_t) {
        timespec now;
        clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &now);
        return jsi::Value(now.tv_sec * 1e3 + now.tv_nsec / 1e6);
      });
  runtime->global().setProperty(*runtime, "processCpuTime", processCpuTime);
  for (int i = 1; i < argc; i++) {
    std::string arg = argv[i];
    if (!option(arg, "global", value)) continue;
    auto eq = value.find('=');
    runtime->global().setProperty(*runtime, value.substr(0, eq).c_str(), jsi::String::createFromUtf8(*runtime, value.substr(eq + 1)));
  }
  try {
#ifdef NATIVE_UNIT
    // Same call the Nitro UI runtime uses for its native framework unit.
    runtime->evaluateSHUnit(sh_export_recon);
#endif
#ifdef NATIVE_APP
    runtime->evaluateSHUnit(sh_export_app);
#endif
    for (int i = 1; i < argc; i++) {
      std::string arg = argv[i];
      if (arg.rfind("--", 0) == 0) continue;
      std::ifstream file(arg, std::ios::binary);
      std::stringstream contents;
      contents << file.rdbuf();
      runtime->evaluateJavaScript(std::make_shared<jsi::StringBuffer>(contents.str()), arg);
    }
  } catch (jsi::JSIException &e) {
    std::cerr << e.what() << std::endl;
    return 1;
  }
  return 0;
}
