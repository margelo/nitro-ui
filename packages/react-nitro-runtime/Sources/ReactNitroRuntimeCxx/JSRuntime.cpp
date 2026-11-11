//
//  JSRuntime.cpp
//  ReactNitroRuntime
//
//  Created by Marc Rousavy on 17.09.26.
//

#include "MappedFileBuffer.hpp"
#include "ReactNitroDispatcher.hpp"
#include <NitroModules/InstallNitro.hpp>
#include <ReactNitroYoga/InstallHermesBindings.hpp>
#include <ReactNitroRuntimeCxx/JSRuntime.hpp>
#include <exception>
#include <hermes/hermes.h>
#include <jsi/instrumentation.h>

// This needs to be automated/code-generated
#include <ReactNitroCore/ReactNitroCoreAutolinking.hpp>
#include <ReactNitroNetworking/ReactNitroNetworkingAutolinking.hpp>
#include <ReactNitroRenderer/ReactNitroRendererAutolinking.hpp>
#include <ReactNitroNavigation/ReactNitroNavigationAutolinking.hpp>

namespace margelo::nitro::runtime {

using namespace margelo;
using namespace facebook;

static std::unique_ptr<facebook::hermes::HermesRuntime> createHermesRuntime() {
  auto config = ::hermes::vm::RuntimeConfig::Builder()
                    .withES6BlockScoping(true)
                    .withES6Proxy(true)
                    .withEnableGenerator(true)
                    .withEnableAsyncGenerators(true)
                    .withIntl(true)
                    .withMicrotaskQueue(true)
                    .build();
  return facebook::hermes::makeHermesRuntime(config);
}

JSRuntime::JSRuntime() : _runtime(createHermesRuntime()), _dispatcher(std::make_shared<ReactNitroDispatcher>(*_runtime)) {
  try {
    _dispatcher->withJSEntry(*_runtime, [&] {
      nitro::yoga::installHermesBindings(*_runtime);
      nitro::install(*_runtime, _dispatcher);
    });

    // Register the shared HybridClass descriptors once for all runtimes.
    static std::once_flag registrationFlag;
    std::call_once(registrationFlag, [] {
      nitro::core::registerHybridClasses();
      nitro::networking::registerHybridClasses();
      nitro::renderer::registerHybridClasses();
      nitro::navigation::registerHybridClasses();
    });
  } catch (...) {
    _dispatcher->invalidate();
    throw;
  }
}

JSRuntime::~JSRuntime() {
  // Destroy the Dispatcher now, before the jsi::Runtime is destroyed.
  // This prevents in-flight weak_ptr<Dispatcher>.lock() from accessing an about-to-be-destroyed Runtime
  if (_dispatcher != nullptr) {
    _dispatcher->invalidate();
  }
}

void JSRuntime::handleMemoryPressure() {
  // The dispatcher drops queued work after runtime teardown.
  _dispatcher->runAsync([runtime = _runtime.get()] {
    runtime->instrumentation().collectGarbage("memory-pressure");
  });
}

nitro::Result<PreparedJavaScript> JSRuntime::prepareJavaScriptFromFile(const std::string& filePath) {
  try {
    auto buffer = loadFile(filePath);
    auto prepared = _runtime->prepareJavaScript(buffer, filePath);
    return nitro::Result<PreparedJavaScript>::withValue(PreparedJavaScript(prepared));
  } catch (...) {
    return nitro::Result<PreparedJavaScript>::withError(std::current_exception());
  }
}

nitro::Result<std::string> JSRuntime::runPreparedJavaScript(PreparedJavaScript preparedJS) {
  try {
    return _dispatcher->withJSEntry(*_runtime, [&] {
      jsi::Value result = _runtime->evaluatePreparedJavaScript(preparedJS.preparedJS);
      return nitro::Result<std::string>::withValue(result.toString(*_runtime).utf8(*_runtime));
    });
  } catch (...) {
    return nitro::Result<std::string>::withError(std::current_exception());
  }
}

nitro::Result<std::string> JSRuntime::runJavaScriptFromFile(const std::string& filePath) {
  return runJavaScriptFromFile(filePath, filePath);
}

nitro::Result<std::string> JSRuntime::runJavaScriptFromFile(const std::string& filePath, const std::string& sourceURL) {
  try {
    auto buffer = loadFile(filePath);
    return _dispatcher->withJSEntry(*_runtime, [&] {
      auto result = _runtime->evaluateJavaScript(buffer, sourceURL);
      return nitro::Result<std::string>::withValue(result.toString(*_runtime).utf8(*_runtime));
    });
  } catch (...) {
    return nitro::Result<std::string>::withError(std::current_exception());
  }
}

std::shared_ptr<jsi::Buffer> JSRuntime::loadFile(const std::string& filePath) {
  return std::make_shared<MappedFileBuffer>(filePath);
}

} // namespace margelo::nitro::runtime
