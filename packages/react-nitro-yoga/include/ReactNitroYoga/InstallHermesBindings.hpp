#pragma once

namespace facebook::hermes {
class HermesRuntime;
}

namespace margelo::nitro::yoga {

/** Install React Nitro's Yoga bindings before application JavaScript runs. */
void installHermesBindings(facebook::hermes::HermesRuntime& runtime);

} // namespace margelo::nitro::yoga
