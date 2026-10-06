#include <hermes/hermes.h>
#include <chrono>
#include <fstream>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <sys/resource.h>
#ifdef BENCH_FRAMEWORK
extern "C" SHUnit* sh_export_yoga(void);
#ifdef NATIVE_FRAMEWORK
extern "C" SHUnit* sh_export_nitro_framework(void);
#endif
static std::shared_ptr<facebook::jsi::Buffer> readFile(const char* path) {
  if (!path) throw std::runtime_error("missing framework benchmark file");
  std::ifstream input(path, std::ios::binary);
  if (!input) throw std::runtime_error("cannot open framework benchmark file");
  std::ostringstream data;
  data << input.rdbuf();
  return std::make_shared<facebook::jsi::StringBuffer>(data.str());
}
#endif

using Clock = std::chrono::steady_clock;
static double ms(Clock::time_point a, Clock::time_point b) {
  return std::chrono::duration<double, std::milli>(b - a).count();
}
int main(int argc, char** argv) {
  try {
    if (argc != 4) throw std::runtime_error("usage: runner bundle scenario iterations");
    std::ifstream file(argv[1], std::ios::binary);
    if (!file) throw std::runtime_error("cannot open bundle");
    std::ostringstream source;
    source << file.rdbuf();
    auto buffer = std::make_shared<facebook::jsi::StringBuffer>(source.str());
#ifdef BENCH_FRAMEWORK
    auto hostBuffer = readFile(std::getenv("NITRO_BENCH_HOST"));
#ifndef NATIVE_FRAMEWORK
    auto frameworkBuffer = readFile(std::getenv("NITRO_BENCH_FRAMEWORK"));
#endif
#endif
    auto config = hermes::vm::RuntimeConfig::Builder()
        .withMicrotaskQueue(true).withEnableGenerator(true)
        .withES6BlockScoping(true).withES6Proxy(true).build();
    auto start = Clock::now();
    auto rt = facebook::hermes::makeHermesRuntime(config);
    auto created = Clock::now();
    auto frameworkStart = created;
    auto frameworkEnd = created;
#ifdef BENCH_FRAMEWORK
    rt->evaluateSHUnit(sh_export_yoga);
    rt->evaluateJavaScript(hostBuffer, "framework-host.hbc");
    frameworkStart = Clock::now();
#ifdef NATIVE_FRAMEWORK
    rt->evaluateSHUnit(sh_export_nitro_framework);
#else
    rt->evaluateJavaScript(frameworkBuffer, "framework.hbc");
#endif
    frameworkEnd = Clock::now();
#endif
    auto prepared = rt->prepareJavaScript(buffer, argv[1]);
    auto compiled = Clock::now();
    rt->evaluatePreparedJavaScript(prepared);
    rt->drainMicrotasks();
    auto loaded = Clock::now();
    rt->global().getPropertyAsFunction(*rt, "benchmark")
        .call(*rt, facebook::jsi::String::createFromUtf8(*rt, argv[2]), std::stoi(argv[3]));
    rt->drainMicrotasks();
    auto finished = Clock::now();
    auto error = rt->global().getProperty(*rt, "benchmarkError");
    if (!error.isUndefined()) throw std::runtime_error(error.toString(*rt).utf8(*rt));
    auto result = rt->global().getProperty(*rt, "benchmarkResult");
    if (!result.isNumber()) throw std::runtime_error("benchmark did not finish");
    struct rusage usage;
    getrusage(RUSAGE_SELF, &usage);
    std::cout.precision(12);
    std::cout << "{\"runtime_ms\":" << ms(start, created)
              << ",\"framework_ms\":" << ms(frameworkStart, frameworkEnd)
              << ",\"prepare_ms\":" << ms(frameworkEnd, compiled)
              << ",\"evaluate_ms\":" << ms(compiled, loaded)
              << ",\"work_ms\":" << ms(loaded, finished)
              << ",\"checksum\":" << result.asNumber()
              << ",\"peak_rss_bytes\":" << usage.ru_maxrss << "}\n";
  } catch (const std::exception& error) {
    std::cerr << error.what() << '\n';
    return 1;
  }
}
