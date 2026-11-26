#include <ReactNitroLayout/InstallHermesBindings.hpp>
#include "SHUnit.h"
#include <hermes/hermes.h>

namespace margelo::nitro::layout {

void installHermesBindings(facebook::hermes::HermesRuntime& runtime) {
  runtime.evaluateSHUnit(sh_export_nitroLayout);
}

} // namespace margelo::nitro::layout
