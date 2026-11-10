#include "AndroidRuntime.hpp"
#include "MappedFileBuffer.hpp"
#include "YogaNode.hpp"
#include <NitroModules/InstallNitro.hpp>
#include <ReactNitroYoga/InstallHermesBindings.hpp>
#include <ReactNitroNetworking/WebSocketRuntime.hpp>
#include <jsi/instrumentation.h>
#include <fbjni/fbjni.h>

namespace margelo::nitro::runtime {
namespace {
  constexpr auto peerConstructor = fj::bindConstructor<RuntimePeer, jlong>();

  // Generated Nitro bindings still use fbjni. Preserve their original Java
  // throwable when an exception crosses this fast-jni native boundary.
  template <typename Function> decltype(auto) preserveJavaException(fj::Env& env, Function&& function) {
    facebook::jni::detail::JniEnvCacher fbjniEnvironment(env.get());
    try {
      return std::forward<Function>(function)();
    } catch (const facebook::jni::JniException& error) {
      const auto throwable = error.getThrowable();
      env.get()->Throw(throwable.get());
      env.checkException();
      throw;
    }
  }
} // namespace
AndroidRuntime::AndroidRuntime(ConstructionKey) {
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
      yoga::installHermesBindings(*_runtime);
      install(*_runtime, _dispatcher);
      networking::WebSocketRuntime::install(_dispatcher);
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
fj::LocalRef<RuntimePeer::Native> AndroidRuntime::create(fj::Env& env, fj::ClassRef<RuntimePeer> clazz) {
  return preserveJavaException(env, [&] {
    auto state = std::make_shared<AndroidRuntime>(ConstructionKey{});
    auto peer = fj::Peer<RuntimePeer>::create(env, clazz, std::move(state), peerConstructor.resolve(env).member.getId());
    return std::move(peer).intoLocal();
  });
}
std::u16string AndroidRuntime::evaluateFile(const std::string& path) {
  auto source = std::make_shared<MappedFileBuffer>(path);
  return _dispatcher->withJSEntry(*_runtime, [&] {
    auto result = _runtime->evaluateJavaScript(source, path);
    return result.toString(*_runtime).utf16(*_runtime);
  });
}
fj::LocalRef<jstring> AndroidRuntime::evaluateFileNative(fj::Env& env, fj::BorrowedRef<RuntimePeer::Native> owner,
                                                       jlong handle, fj::BorrowedRef<jstring> path) {
  const auto state = fj::Peer<RuntimePeer>::leaseFromNative(env, owner, handle);
  return preserveJavaException(env, [&] { return env.newUtf16(state->evaluateFile(env.toUtf8(path))); });
}
void AndroidRuntime::setDisplayScaleNative(fj::Env& env, fj::BorrowedRef<RuntimePeer::Native> owner, jlong handle,
                                          jdouble scale) {
  const auto state = fj::Peer<RuntimePeer>::leaseFromNative(env, owner, handle);
  renderer::YogaNode::setPointScaleFactor(scale);
}
void AndroidRuntime::setActiveNative(fj::Env& env, fj::BorrowedRef<RuntimePeer::Native> owner, jlong handle,
                                    jboolean active) {
  const auto state = fj::Peer<RuntimePeer>::leaseFromNative(env, owner, handle);
  preserveJavaException(env, [&] { state->_dispatcher->setActive(active != JNI_FALSE); });
}
void AndroidRuntime::handleMemoryPressureNative(fj::Env& env, fj::BorrowedRef<RuntimePeer::Native> owner, jlong handle) {
  const auto state = fj::Peer<RuntimePeer>::leaseFromNative(env, owner, handle);
  preserveJavaException(env, [&] {
    state->_dispatcher->runAsync([runtime = state->_runtime.get()] {
      runtime->instrumentation().collectGarbage("memory-pressure");
    });
  });
}
void AndroidRuntime::registerNatives(fj::Env& env) {
  const auto clazz = env.findClass<RuntimePeer>();
  const JNINativeMethod methods[] = {
      fj::nativeMethod<&AndroidRuntime::create>("create"),
      fj::nativeMethod<&AndroidRuntime::evaluateFileNative>("evaluateFileNative"),
      fj::nativeMethod<&AndroidRuntime::setActiveNative>("setActiveNative"),
      fj::nativeMethod<&AndroidRuntime::handleMemoryPressureNative>("handleMemoryPressureNative"),
      fj::nativeMethod<&AndroidRuntime::setDisplayScaleNative>("setDisplayScaleNative"),
  };
  fj::registerNatives(env, clazz, methods);
}
} // namespace margelo::nitro::runtime
