#include "AndroidRuntime.hpp"
#include "ReactNitroAppOnLoad.hpp"
#include "YogaNode.hpp"
#include "ImagePixels.hpp"
#include <NitroOnLoad.hpp>
#include <ReactNitroCore/private/ReactNitroCoreOnLoad.hpp>
#include <ReactNitroDev/private/ReactNitroDevOnLoad.hpp>
#include <ReactNitroNetworking/private/ReactNitroNetworkingOnLoad.hpp>
#include <ReactNitroRenderer/private/ReactNitroRendererOnLoad.hpp>
#include <ReactNitroNavigation/private/ReactNitroNavigationOnLoad.hpp>
#include <fbjni/fbjni.h>

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
  return facebook::jni::initialize(vm, [] {
    margelo::nitro::registerNatives();
    margelo::nitro::core::registerAllNatives();
    margelo::nitro::dev::registerAllNatives();
    margelo::nitro::networking::registerAllNatives();
    margelo::nitro::renderer::registerAllNatives();
    margelo::nitro::navigation::registerAllNatives();
    margelo::nitro::renderer::YogaNode::registerNatives();
    margelo::nitro::renderer::ImagePixels::registerNatives();
    margelo::nitro::runtime::AndroidRuntime::registerNatives();
    reactNitroRegisterAppNatives();
  });
}
