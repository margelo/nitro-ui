#pragma once

namespace facebook::hermes {
class HermesRuntime;
}

namespace margelo::nitro::starlight {

/** Install React Nitro's Starlight bindings before application JavaScript runs. */
void installHermesBindings(facebook::hermes::HermesRuntime& runtime);

} // namespace margelo::nitro::starlight
