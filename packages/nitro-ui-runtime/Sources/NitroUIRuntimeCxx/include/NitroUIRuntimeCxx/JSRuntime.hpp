//
//  JSRuntime.hpp
//  NitroUIRuntime
//
//  Created by Marc Rousavy on 17.09.26.
//

#pragma once

// Each Nitro module declares parts of the margelo::nitro namespace, and Swift treats the namespace as owned
// by one of them. Re-export the renderer, so Swift files that import this module can name the namespace.
#include <NitroUIRendererAppleCxx/NitroUIRendererAppleCxx.h>
#include <NitroUIRuntimeCoreCxx/JSRuntime.hpp>

namespace margelo::nitro::runtime {

/** Creates a runtime with the layout bindings and the renderer and navigation HybridObjects installed. */
JSRuntime makeUIRuntime();

} // namespace margelo::nitro::runtime
