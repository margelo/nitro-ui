//
//  BundleEvaluation.hpp
//  NitroUIRuntime
//

#pragma once

#include <jsi/jsi.h>

namespace margelo::nitro::runtime {

/**
 Installs `globalThis.__nitroUIEvaluateBundle(bytes, sourceURL)`.

 It runs JavaScript source or Hermes bytecode that the app has in memory, such as a
 Module Federation remote it downloaded. Hermes reports a bytecode version mismatch.
 */
void installBundleEvaluation(facebook::jsi::Runtime& runtime);

} // namespace margelo::nitro::runtime
