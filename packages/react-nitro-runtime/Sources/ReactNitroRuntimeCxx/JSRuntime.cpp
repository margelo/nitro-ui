//
//  JSRuntime.cpp
//  ReactNitroRuntime
//
//  Created by Marc Rousavy on 17.09.26.
//

#include "MappedFileBuffer.hpp"
#include <NitroModulesAppleCxx/UIThreadDispatcher.hpp>
#include <NitroModulesCxx/InstallNitro.hpp>
#include <ReactNitroYoga/InstallHermesBindings.hpp>
#include <ReactNitroRuntimeCxx/JSRuntime.hpp>
#ifdef REACT_NITRO_STATIC_FRAMEWORK
#include <ReactNitroStaticFramework/Install.hpp>
#endif
#include <exception>
#include <hermes/hermes.h>

// This needs to be automated/code-generated
#include <ReactNitroCoreAppleCxx/ReactNitroCoreAutolinking.hpp>
#include <ReactNitroNetworkingAppleCxx/ReactNitroNetworkingAutolinking.hpp>
#include <ReactNitroRendererAppleCxx/ReactNitroRendererAutolinking.hpp>

namespace margelo::nitro {

using namespace facebook;

JSRuntime::JSRuntime() {
  // 1. Create Hermes Runtime
  auto config = ::hermes::vm::RuntimeConfig::Builder()
                    .withES6BlockScoping(true)
                    .withES6Proxy(true)
                    .withEnableGenerator(true)
                    .withEnableAsyncGenerators(true)
                    .withIntl(true)
                    .withMicrotaskQueue(true)
                    .build();
  _runtime = facebook::hermes::makeHermesRuntime(config);
  margelo::nitro::yoga::installHermesBindings(*_runtime);

  // 2. Install Nitro
  auto dispatcher = std::make_shared<margelo::nitro::UIThreadDispatcher>();
  margelo::nitro::install(*_runtime, dispatcher);
  
  // 3. Install all autolinked Hybrid Objects exactly once
  // TODO: Should this run once per JSRuntime once we refactor to the new Nitro Prototype architecture
  static std::once_flag registrationFlag;
  std::call_once(registrationFlag, [] {
    margelo::nitro::core::registerHybridObjectConstructors();
    margelo::nitro::networking::registerHybridObjectConstructors();
    margelo::nitro::renderer::registerHybridObjectConstructors();
  });
}

void JSRuntime::ensureFrameworkInstalled() {
#ifdef REACT_NITRO_STATIC_FRAMEWORK
  if (!_frameworkInstalled) {
    installStaticFramework(*_runtime);
    _frameworkInstalled = true;
  }
#endif
}

Result<PreparedJavaScript> JSRuntime::prepareJavaScriptFromFile(const std::string& filePath) {
  try {
    auto buffer = loadFile(filePath);
    auto prepared = _runtime->prepareJavaScript(buffer, filePath);
    return Result<PreparedJavaScript>::withValue(PreparedJavaScript(prepared));
  } catch (...) {
    return Result<PreparedJavaScript>::withError(std::current_exception());
  }
}

Result<std::string> JSRuntime::runPreparedJavaScript(PreparedJavaScript preparedJS) {
  try {
    ensureFrameworkInstalled();
    jsi::Value result = _runtime->evaluatePreparedJavaScript(preparedJS.preparedJS);
    _runtime->drainMicrotasks();
    return Result<std::string>::withValue(result.toString(*_runtime).utf8(*_runtime));
  } catch (...) {
    return Result<std::string>::withError(std::current_exception());
  }
}

Result<std::string> JSRuntime::runJavaScriptFromFile(const std::string& filePath) {
  try {
    auto buffer = loadFile(filePath);
    ensureFrameworkInstalled();
    auto result = _runtime->evaluateJavaScript(buffer, filePath);
    _runtime->drainMicrotasks();
    return Result<std::string>::withValue(result.toString(*_runtime).utf8(*_runtime));
  } catch (...) {
    return Result<std::string>::withError(std::current_exception());
  }
}

std::shared_ptr<jsi::Buffer> JSRuntime::loadFile(const std::string& filePath) {
  return std::make_shared<MappedFileBuffer>(filePath);
}

} // namespace margelo::nitro
