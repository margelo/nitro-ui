#pragma once

#include <NitroModulesCxx/HybridObject.hpp>

namespace hybrid_function_benchmark {

using namespace facebook;
using namespace margelo::nitro;

struct Spec : virtual HybridObject {
  Spec() : HybridObject("Spec") {}
  virtual double step(double value) = 0;
};

struct Simple final : Spec {
  Simple() : HybridObject("Simple") {}
  double step(double value) override;
  double getBias();
  void setBias(double value);
  jsi::Value rawStep(jsi::Runtime&, const jsi::Value&, const jsi::Value* args, size_t);
  jsi::Value callAndRead(jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* args, size_t);
  double bias = 1;
};

struct Left : virtual HybridObject, virtual Spec {
  Left() : HybridObject("Left") {}
  double padding[3] = {};
};

struct Right : virtual HybridObject, virtual Spec {
  Right() : HybridObject("Right") {}
  double padding[5] = {};
};

struct Diamond final : Left, Right {
  Diamond() : HybridObject("Diamond") {}
  double step(double value) override;
  double bias = 1;
};

struct Open : Spec {
  Open() : HybridObject("Open") {}
  double step(double value) override;
};

struct OpenChild final : Open {
  OpenChild() : HybridObject("OpenChild") {}
  double step(double value) override;
};

// Factories and implementations live in another translation unit; no LTO.
std::shared_ptr<Simple> makeSimple();
std::shared_ptr<Diamond> makeDiamond();
std::shared_ptr<Open> makeOpenChild();

} // namespace hybrid_function_benchmark
