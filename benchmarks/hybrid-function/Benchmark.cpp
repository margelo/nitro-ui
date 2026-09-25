#include "BaselineHybridFunction.hpp"
#include "Fixtures.hpp"
#include <NitroModulesCxx/HybridNitroModulesProxy.hpp>
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <hermes/hermes.h>
#include <numeric>
#include <random>
#include <stdexcept>
#include <string>
#include <vector>

using namespace hybrid_function_benchmark;
using Clock = std::chrono::steady_clock;

static void require(bool condition, const char* message) {
  if (!condition) {
    throw std::runtime_error(message);
  }
}

static jsi::Value receiver(jsi::Runtime& runtime, std::shared_ptr<jsi::NativeState> state) {
  jsi::Object object(runtime);
  object.setNativeState(runtime, std::move(state));
  return object;
}

static jsi::Value evaluate(jsi::Runtime& runtime, const std::string& source) {
  return runtime.evaluateJavaScript(std::make_shared<jsi::StringBuffer>(source), "hybrid-function-benchmark.js");
}

static void testDispatch(jsi::Runtime& runtime) {
  auto simple = makeSimple();
  auto diamond = makeDiamond();
  auto simpleReceiver = receiver(runtime, simple);
  auto diamondReceiver = receiver(runtime, diamond);
  jsi::Value arg{4};
  auto method = HybridFunction::createHybridFunction("step", &Simple::step, FunctionKind::METHOD).getHostFunction();
  auto diamondMethod = HybridFunction::createHybridFunction("step", &Diamond::step, FunctionKind::METHOD).getHostFunction();
  require(method(runtime, simpleReceiver, &arg, 1).asNumber() == 5, "Final method failed");
  require(diamondMethod(runtime, diamondReceiver, &arg, 1).asNumber() == 5, "Virtual diamond pointer adjustment failed");

  auto getter = HybridFunction::createHybridFunction("bias", &Simple::getBias, FunctionKind::GETTER).getHostFunction();
  auto setter = HybridFunction::createHybridFunction("bias", &Simple::setBias, FunctionKind::SETTER).getHostFunction();
  setter(runtime, simpleReceiver, &arg, 1);
  require(getter(runtime, simpleReceiver, &arg, 0).asNumber() == 4, "Final getter/setter failed");
  auto raw = HybridFunction::createRawHybridFunction("rawStep", 1, &Simple::rawStep).getHostFunction();
  require(raw(runtime, simpleReceiver, &arg, 1).asNumber() == 8, "Raw final method failed");

  auto specMethod = HybridFunction::createHybridFunction("step", &Spec::step, FunctionKind::METHOD).getHostFunction();
  require(specMethod(runtime, diamondReceiver, &arg, 1).asNumber() == 5, "Abstract spec rejected a subclass");
  auto openMethod = HybridFunction::createHybridFunction("step", &Open::step, FunctionKind::METHOD).getHostFunction();
  auto childReceiver = receiver(runtime, makeOpenChild());
  require(openMethod(runtime, childReceiver, &arg, 1).asNumber() == 24, "Non-final receiver lost virtual dispatch");

  auto mustThrow = [&](const jsi::HostFunctionType& function, const jsi::Value& self, size_t count) {
    bool threw = false;
    try {
      function(runtime, self, &arg, count);
    } catch (const jsi::JSError&) {
      threw = true;
    }
    require(threw, "Invalid call did not throw JSError");
  };
  mustThrow(method, diamondReceiver, 1);
  mustThrow(raw, diamondReceiver, 1);
  mustThrow(method, simpleReceiver, 0);
  auto foreignReceiver = receiver(runtime, std::make_shared<jsi::NativeState>());
  mustThrow(method, foreignReceiver, 1);
  auto disposedReceiver = receiver(runtime, nullptr);
  mustThrow(method, disposedReceiver, 1);
  mustThrow(raw, disposedReceiver, 1);
#ifdef NITRO_DEBUG
  mustThrow(specMethod, disposedReceiver, 1);
#endif

  // Removing NativeState from reentrant JS must not invalidate the active call.
  auto reentrant = makeSimple();
  auto object = reentrant->toObject(runtime).asObject(runtime);
  object.setProperty(runtime, "callAndRead",
                     HybridFunction::createRawHybridFunction("callAndRead", 1, &Simple::callAndRead).toJSFunction(runtime));
  runtime.global().setProperty(runtime, "reentrant", object);
  reentrant.reset();
  require(evaluate(runtime, "reentrant.callAndRead(() => reentrant.dispose())").asNumber() == 1, "Reentrant disposal broke active call");
  auto disposed = runtime.global().getProperty(runtime, "reentrant");
  mustThrow(method, disposed, 1);
  runtime.global().setProperty(runtime, "reentrant", jsi::Value::undefined());
  std::fprintf(stderr,
               "PASS: final typed/raw calls, properties, diamond adjustment, subclass fallback, invalid/null states, reentrant disposal\n");
}

struct Case {
  std::string name;
  std::string version;
  jsi::Object object;
  double bias;
  bool takesArgument;
  std::vector<double> samples;
};

int main(int argc, char** argv) {
  try {
    bool testOnly = argc > 1 && std::string(argv[1]) == "--test-only";
    int iterations = argc > 1 && !testOnly ? std::stoi(argv[1]) : 1000000;
    int rounds = argc > 2 ? std::stoi(argv[2]) : 15;
    require(iterations > 0 && rounds > 0, "Iterations and rounds must be positive");
    auto runtime = facebook::hermes::makeHermesRuntime(::hermes::vm::RuntimeConfig::Builder().withEnableJIT(false).build());
    auto& rt = *runtime;
    testDispatch(rt);
    if (testOnly) {
      return 0;
    }
    std::vector<Case> cases;
    auto add = [&](std::string name, std::string version, const std::shared_ptr<jsi::NativeState>& state,
                   const jsi::HostFunctionType& function, double bias, bool takesArgument = true) {
      jsi::Object prototype(rt);
      prototype.setProperty(
          rt, "step", jsi::Function::createFromHostFunction(rt, jsi::PropNameID::forAscii(rt, "step"), takesArgument ? 1 : 0, function));
      auto object = jsi::Object::create(rt, jsi::Value(rt, prototype));
      object.setNativeState(rt, state);
      cases.push_back({std::move(name), std::move(version), std::move(object), bias, takesArgument, {}});
    };
    auto simple = makeSimple();
    auto diamond = makeDiamond();
    auto proxy = std::make_shared<HybridNitroModulesProxy>();
    auto typedPair = [&]<typename T, typename... Args>(const char* name, const std::shared_ptr<T>& instance,
                                                       InstanceMethod<T, double, Args...> method, double bias) {
      add(name, "before", instance, BaselineHybridFunction::createHybridFunction("step", method, FunctionKind::METHOD).getHostFunction(),
          bias, sizeof...(Args) != 0);
      add(name, "after", instance, HybridFunction::createHybridFunction("step", method, FunctionKind::METHOD).getHostFunction(), bias,
          sizeof...(Args) != 0);
    };
    typedPair("final_simple", simple, &Simple::step, 1);
    typedPair("final_diamond", diamond, &Diamond::step, 1);
    typedPair("abstract_simple", std::shared_ptr<Spec>(simple), &Spec::step, 1);
    typedPair("abstract_diamond", std::shared_ptr<Spec>(diamond), &Spec::step, 1);
    typedPair("nonfinal_subclass", makeOpenChild(), &Open::step, 20);
    typedPair("nitro_proxy", proxy, &HybridNitroModulesProxy::debug_getTotalAllocatedHybridObjects,
              proxy->debug_getTotalAllocatedHybridObjects());
    add("final_raw", "before", simple, BaselineHybridFunction::createRawHybridFunction("step", 1, &Simple::rawStep).getHostFunction(), 1);
    add("final_raw", "after", simple, HybridFunction::createRawHybridFunction("step", 1, &Simple::rawStep).getHostFunction(), 1);

    evaluate(rt, R"JS(
      function loop(obj, n) { var sum = 0; for (var i = 0; i < n; ++i) sum += obj.step(i); return sum; }
      function noArgs(obj, n) { var sum = 0; for (var i = 0; i < n; ++i) sum += obj.step(); return sum; }
    )JS");
    auto loop = rt.global().getPropertyAsFunction(rt, "loop");
    auto noArgs = rt.global().getPropertyAsFunction(rt, "noArgs");
    auto measure = [&](Case& c, int count) {
      auto start = Clock::now();
      auto result = (c.takesArgument ? loop : noArgs).call(rt, c.object, count);
      auto end = Clock::now();
      double expected = count * c.bias + (c.takesArgument ? double(count) * (count - 1) / 2 : 0);
      require(result.asNumber() == expected, "Benchmark checksum failed");
      return std::chrono::duration<double, std::nano>(end - start).count() / count;
    };
    for (auto& c : cases) {
      measure(c, 100000);
    }
    std::vector<size_t> order(cases.size());
    std::iota(order.begin(), order.end(), 0);
    std::mt19937 random(42);
    for (int round = 0; round < rounds; ++round) {
      std::shuffle(order.begin(), order.end(), random);
      for (auto index : order) {
        cases[index].samples.push_back(measure(cases[index], iterations));
      }
    }
    std::puts("case,version,median_ns,min_ns,max_ns,iterations,rounds");
    for (auto& c : cases) {
      std::sort(c.samples.begin(), c.samples.end());
      double median = (c.samples[(rounds - 1) / 2] + c.samples[rounds / 2]) / 2;
      std::printf("%s,%s,%.3f,%.3f,%.3f,%d,%d\n", c.name.c_str(), c.version.c_str(), median, c.samples.front(), c.samples.back(),
                  iterations, rounds);
    }
  } catch (const std::exception& error) {
    std::fprintf(stderr, "%s\n", error.what());
    return 1;
  }
}
