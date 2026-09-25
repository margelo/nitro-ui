#include "Fixtures.hpp"

namespace hybrid_function_benchmark {

double Simple::step(double value) {
  return value + bias;
}

double Simple::getBias() {
  return bias;
}

void Simple::setBias(double value) {
  bias = value;
}

jsi::Value Simple::rawStep(jsi::Runtime&, const jsi::Value&, const jsi::Value* args, size_t) {
  return step(args[0].asNumber());
}

jsi::Value Simple::callAndRead(jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* args, size_t) {
  args[0].asObject(runtime).asFunction(runtime).call(runtime);
  return bias;
}

double Diamond::step(double value) {
  return value + bias;
}

double Open::step(double value) {
  return value + 10;
}

double OpenChild::step(double value) {
  return value + 20;
}

std::shared_ptr<Simple> makeSimple() {
  return std::make_shared<Simple>();
}

std::shared_ptr<Diamond> makeDiamond() {
  return std::make_shared<Diamond>();
}

std::shared_ptr<Open> makeOpenChild() {
  return std::make_shared<OpenChild>();
}

} // namespace hybrid_function_benchmark
