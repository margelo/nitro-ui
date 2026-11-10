#include "AndroidRuntime.hpp"
#include "ReactNitroAppOnLoad.hpp"
#include "YogaNode.hpp"
#include "ImagePixels.hpp"
#include <NitroOnLoad.hpp>
#include <ReactNitroCore/private/ReactNitroCoreOnLoad.hpp>
#include <ReactNitroNetworking/private/ReactNitroNetworkingOnLoad.hpp>
#include <ReactNitroRenderer/private/ReactNitroRendererOnLoad.hpp>
#include <ReactNitroNavigation/private/ReactNitroNavigationOnLoad.hpp>
#include <fbjni/fbjni.h>

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
  return facebook::jni::initialize(vm, [vm] {
    margelo::fastjni::initialize(vm);
    JNIEnv* raw = nullptr;
    if (vm->GetEnv(reinterpret_cast<void**>(&raw), JNI_VERSION_1_6) != JNI_OK || !raw)
      throw std::runtime_error("JNI_OnLoad requires an attached thread.");
    margelo::fastjni::Env env(raw);
    try {
      margelo::nitro::registerNatives();
      margelo::nitro::core::registerAllNatives();
      margelo::nitro::networking::registerAllNatives();
      margelo::nitro::renderer::registerAllNatives();
      margelo::nitro::navigation::registerAllNatives();
      margelo::nitro::renderer::YogaNode::registerNatives(env);
      margelo::nitro::renderer::ImagePixels::registerNatives();
      margelo::nitro::runtime::AndroidRuntime::registerNatives(env);
      reactNitroRegisterAppNatives();
    } catch (const margelo::fastjni::JavaException& error) {
      throw facebook::jni::JniException(facebook::jni::wrap_alias(error.throwable()));
    }
  });
}
