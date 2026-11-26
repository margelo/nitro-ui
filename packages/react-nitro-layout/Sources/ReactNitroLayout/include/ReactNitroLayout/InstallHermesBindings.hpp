#pragma once

namespace facebook::hermes {
class HermesRuntime;
}

namespace margelo::nitro::layout {

/** Install React Nitro's layout bindings before application JavaScript runs. */
void installHermesBindings(facebook::hermes::HermesRuntime& runtime);

} // namespace margelo::nitro::layout
