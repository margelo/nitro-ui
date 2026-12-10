#include <NitroUILayout/InstallHermesBindings.hpp>
#include <NitroUIRuntimeCxx/JSRuntime.hpp>
#include <NitroUIRuntimeCxx/StaticFramework.h>
#include <mutex>

// This needs to be automated/code-generated
#include <NitroUINetworking/NitroUINetworkingAutolinking.hpp>
#include <NitroUIRenderer/NitroUIRendererAutolinking.hpp>
#include <NitroUINavigation/NitroUINavigationAutolinking.hpp>

static constinit SHUnitCreator registeredStaticFramework = nullptr;

void NitroUIRegisterStaticFramework(SHUnitCreator createUnit) {
  registeredStaticFramework = createUnit;
}

namespace margelo::nitro::runtime {

JSRuntime makeUIRuntime() {
  return JSRuntime([](facebook::hermes::HermesRuntime& runtime) { nitro::layout::installHermesBindings(runtime); },
                   [] {
                     // Register the shared HybridClass descriptors once for all runtimes.
                     static std::once_flag registrationFlag;
                     std::call_once(registrationFlag, [] {
                       nitro::networking::registerHybridClasses();
                       nitro::renderer::registerHybridClasses();
                       nitro::navigation::registerHybridClasses();
                     });
                   },
                   registeredStaticFramework);
}

} // namespace margelo::nitro::runtime
