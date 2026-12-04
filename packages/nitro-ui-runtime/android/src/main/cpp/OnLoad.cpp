#include "AndroidRuntime.hpp"
#include "BackdropBoxBlur.hpp"
#include "NitroUIAppOnLoad.hpp"
#include "LayoutNode.hpp"
#include "ImagePixels.hpp"
#include <NitroOnLoad.hpp>
#include <NitroUICore/private/NitroUICoreOnLoad.hpp>
#ifdef NITRO_UI_DEV_TOOLS
#include <NitroUIDev/private/NitroUIDevOnLoad.hpp>
#endif
#include <NitroUINetworking/private/NitroUINetworkingOnLoad.hpp>
#include <NitroUIRenderer/private/NitroUIRendererOnLoad.hpp>
#include <NitroUINavigation/private/NitroUINavigationOnLoad.hpp>
#include <fbjni/fbjni.h>

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
  return facebook::jni::initialize(vm, [] {
    margelo::nitro::registerNatives();
    margelo::nitro::core::registerAllNatives();
#ifdef NITRO_UI_DEV_TOOLS
    margelo::nitro::dev::registerAllNatives();
#endif
    margelo::nitro::networking::registerAllNatives();
    margelo::nitro::renderer::registerAllNatives();
    margelo::nitro::navigation::registerAllNatives();
    margelo::nitro::renderer::LayoutNode::registerNatives();
    margelo::nitro::renderer::BackdropBoxBlur::registerNatives();
    margelo::nitro::renderer::ImagePixels::registerNatives();
    margelo::nitro::runtime::AndroidRuntime::registerNatives();
    nitroUIRegisterAppNatives();
  });
}
