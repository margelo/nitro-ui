#include "AndroidRuntime.hpp"
#include "ReactNitroAppOnLoad.hpp"
#include "LayoutNode.hpp"
#include "ImagePixels.hpp"
#include <NitroOnLoad.hpp>
#include <ReactNitroCore/private/ReactNitroCoreOnLoad.hpp>
#ifdef REACT_NITRO_DEV_TOOLS
#include <ReactNitroDev/private/ReactNitroDevOnLoad.hpp>
#endif
#include <ReactNitroNetworking/private/ReactNitroNetworkingOnLoad.hpp>
#include <ReactNitroRenderer/private/ReactNitroRendererOnLoad.hpp>
#include <ReactNitroNavigation/private/ReactNitroNavigationOnLoad.hpp>
#include <fbjni/fbjni.h>

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
  return facebook::jni::initialize(vm, [] {
    margelo::nitro::registerNatives();
    margelo::nitro::core::registerAllNatives();
#ifdef REACT_NITRO_DEV_TOOLS
    margelo::nitro::dev::registerAllNatives();
#endif
    margelo::nitro::networking::registerAllNatives();
    margelo::nitro::renderer::registerAllNatives();
    margelo::nitro::navigation::registerAllNatives();
    margelo::nitro::renderer::LayoutNode::registerNatives();
    margelo::nitro::renderer::ImagePixels::registerNatives();
    margelo::nitro::runtime::AndroidRuntime::registerNatives();
    reactNitroRegisterAppNatives();
  });
}
