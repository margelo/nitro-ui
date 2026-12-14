#include "AndroidRuntime.hpp"
#include "AssetBuffer.hpp"
#include "MappedFileBuffer.hpp"
#include <NitroModules/InstallNitro.hpp>
#include <NitroUILayout/InstallHermesBindings.hpp>
#include <NitroUINetworking/WebSocketRuntime.hpp>
#include <NitroUIRuntimeCxx/RuntimeErrorObserver.hpp>
#include <jsi/instrumentation.h>

#ifdef NITRO_UI_STATIC_FRAMEWORK
extern "C" SHUnit* sh_export_nitro_framework(void);
#endif

namespace margelo::nitro::runtime {
using namespace facebook::jni;
AndroidRuntime::AndroidRuntime() {
  auto config = ::hermes::vm::RuntimeConfig::Builder()
                    .withES6BlockScoping(true)
                    .withES6Proxy(true)
                    .withEnableGenerator(true)
                    .withEnableAsyncGenerators(true)
                    .withIntl(true)
                    .withMicrotaskQueue(true)
                    .build();
  _runtime = facebook::hermes::makeHermesRuntime(config);
  _dispatcher = std::make_shared<AndroidDispatcher>(*_runtime);
  try {
    _dispatcher->withJSEntry(*_runtime, [&] {
      layout::installHermesBindings(*_runtime);
      install(*_runtime, _dispatcher);
      networking::WebSocketRuntime::install(_dispatcher);
      auto reportFn = facebook::jsi::Function::createFromHostFunction(
          *_runtime,
          facebook::jsi::PropNameID::forAscii(*_runtime, "__nitroUIReportUncaughtError"),
          2,
          [](facebook::jsi::Runtime& rt, const facebook::jsi::Value&, const facebook::jsi::Value* args, size_t count)
              -> facebook::jsi::Value {
            std::string source = (count > 0 && args[0].isString()) ? args[0].asString(rt).utf8(rt) : "JS";
            std::string message = (count > 1 && args[1].isString()) ? args[1].asString(rt).utf8(rt) : "Unknown JS error";
            reportRuntimeErrorMessage(source.c_str(), message.c_str());
            return facebook::jsi::Value::undefined();
          });
      _runtime->global().setProperty(*_runtime, "__nitroUIReportUncaughtError", std::move(reportFn));
#ifdef NITRO_UI_STATIC_FRAMEWORK
      _runtime->evaluateSHUnit(sh_export_nitro_framework);
#endif
    });
  } catch (...) {
    _dispatcher->invalidate();
    throw;
  }
}
AndroidRuntime::~AndroidRuntime() {
  networking::WebSocketRuntime::close();
  _dispatcher->invalidate();
}
local_ref<AndroidRuntime::jhybriddata> AndroidRuntime::initHybrid(alias_ref<jhybridobject>) {
  return makeCxxInstance();
}
std::string AndroidRuntime::evaluateFileNative(const std::string& path, const std::string& sourceURL) {
  auto source = std::make_shared<MappedFileBuffer>(path);
  return _dispatcher->withJSEntry(*_runtime, [&] {
    auto result = _runtime->evaluateJavaScript(source, sourceURL);
    return result.toString(*_runtime).utf8(*_runtime);
  });
}
namespace {
void forwardErrorToJava(const char* source, const char* message) {
  try {
    facebook::jni::ThreadScope::WithClassLoader([&] {
      static const auto runtimeClass =
          facebook::jni::findClassStatic("com/margelo/nitroui/runtime/JSRuntime");
      static const auto onError =
          runtimeClass->getStaticMethod<void(std::string, std::string)>("onNativeRuntimeError");
      onError(runtimeClass, source != nullptr ? source : "Runtime", message != nullptr ? message : "Unknown error");
    });
  } catch (...) {
    // Never propagate JNI errors out of the C++ error observer.
  }
}
} // namespace

void AndroidRuntime::setErrorObserverEnabledNative(alias_ref<jclass>, bool enabled) {
  setRuntimeErrorCallback(enabled ? &forwardErrorToJava : nullptr);
}

std::string AndroidRuntime::evaluateAssetNative(
    alias_ref<AssetManager> assets,
    const std::string& name,
    const std::string& sourceURL) {
  auto source = std::make_shared<AssetBuffer>(assets, name);
  return _dispatcher->withJSEntry(*_runtime, [&] {
    auto result = _runtime->evaluateJavaScript(source, sourceURL);
    return result.toString(*_runtime).utf8(*_runtime);
  });
}
void AndroidRuntime::setActiveNative(bool active) {
  _dispatcher->setActive(active);
}
void AndroidRuntime::handleMemoryPressureNative() {
  _dispatcher->runAsync([runtime = _runtime.get()] { runtime->instrumentation().collectGarbage("memory-pressure"); });
}
void AndroidRuntime::registerNatives() {
  registerHybrid({makeNativeMethod("initHybrid", AndroidRuntime::initHybrid),
                  makeNativeMethod("setErrorObserverEnabledNative", AndroidRuntime::setErrorObserverEnabledNative),
                  makeNativeMethod("evaluateFileNative", AndroidRuntime::evaluateFileNative),
                  makeNativeMethod("evaluateAssetNative", AndroidRuntime::evaluateAssetNative),
                  makeNativeMethod("setActiveNative", AndroidRuntime::setActiveNative),
                  makeNativeMethod("handleMemoryPressureNative", AndroidRuntime::handleMemoryPressureNative)});
}
} // namespace margelo::nitro::runtime
