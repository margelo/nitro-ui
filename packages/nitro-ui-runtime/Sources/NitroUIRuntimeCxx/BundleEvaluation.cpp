//
//  BundleEvaluation.cpp
//  NitroUIRuntime
//

#include "BundleEvaluation.hpp"
#include <cstddef>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace margelo::nitro::runtime {

using namespace facebook;

namespace {

/**
 Owns a copy of a bundle. JavaScript can change or collect its ArrayBuffer,
 while Hermes keeps reading bytecode from the buffer after evaluation.
 */
class OwnedBuffer final : public jsi::Buffer {
public:
  OwnedBuffer(const uint8_t* data, size_t size) : _bytes(data, data + size) {}

  size_t size() const override {
    return _bytes.size();
  }

  const uint8_t* data() const override {
    return _bytes.data();
  }

private:
  std::vector<uint8_t> _bytes;
};

jsi::Value evaluateBundle(jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* arguments, size_t count) {
  if (count != 2 || !arguments[0].isObject() || !arguments[1].isString()) {
    throw jsi::JSError(runtime, "__nitroUIEvaluateBundle expects an ArrayBuffer and a source URL.");
  }

  jsi::Object object = arguments[0].getObject(runtime);
  if (!object.isArrayBuffer(runtime)) {
    throw jsi::JSError(runtime, "__nitroUIEvaluateBundle expects the bundle as an ArrayBuffer.");
  }

  jsi::ArrayBuffer bytes = object.getArrayBuffer(runtime);
  auto buffer = std::make_shared<OwnedBuffer>(bytes.data(runtime), bytes.size(runtime));
  std::string sourceURL = arguments[1].getString(runtime).utf8(runtime);

  return runtime.evaluateJavaScript(buffer, sourceURL);
}

} // namespace

void installBundleEvaluation(jsi::Runtime& runtime) {
  auto name = jsi::PropNameID::forAscii(runtime, "__nitroUIEvaluateBundle");
  auto function = jsi::Function::createFromHostFunction(runtime, name, 2, evaluateBundle);
  runtime.global().setProperty(runtime, name, function);
}

} // namespace margelo::nitro::runtime
