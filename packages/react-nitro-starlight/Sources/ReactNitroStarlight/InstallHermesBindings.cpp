#include <ReactNitroStarlight/InstallHermesBindings.hpp>
#include "SHUnit.h"
#include <hermes/hermes.h>

namespace margelo::nitro::starlight {

void installHermesBindings(facebook::hermes::HermesRuntime& runtime) {
  runtime.evaluateSHUnit(sh_export_starlight);
}

} // namespace margelo::nitro::starlight
