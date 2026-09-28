#include <ReactNitroYoga/InstallHermesBindings.hpp>
#include "SHUnit.h"
#include <hermes/hermes.h>

namespace margelo::nitro::yoga {

void installHermesBindings(facebook::hermes::HermesRuntime& runtime) {
  runtime.evaluateSHUnit(sh_export_yoga);
}

} // namespace margelo::nitro::yoga
