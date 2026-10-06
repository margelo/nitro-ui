#include <ReactNitroStaticFramework/Install.hpp>

#ifdef NDEBUG
extern "C" SHUnit* sh_export_nitro_framework(void);
#endif
namespace margelo::nitro {
void installStaticFramework(facebook::hermes::HermesRuntime& runtime) {
#ifdef NDEBUG
  runtime.evaluateSHUnit(sh_export_nitro_framework);
#endif
}
}
