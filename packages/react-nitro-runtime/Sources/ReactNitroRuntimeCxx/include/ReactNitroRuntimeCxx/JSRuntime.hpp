//
//  JSRuntime.hpp
//  ReactNitroRuntime
//
//  Created by Marc Rousavy on 17.09.26.
//

#pragma once

// Each Nitro module declares parts of the margelo::nitro namespace, and Swift treats the namespace as owned
// by one of them. Re-export the renderer, so Swift files that import this module can name the namespace.
#include <ReactNitroRendererAppleCxx/ReactNitroRendererAppleCxx.h>
#include <NitroModules/Result.hpp>
#include <hermes/hermes.h>
#include <jsi/jsi.h>
#include <exception>
#include <memory>
#include <string>
#include <swift/bridging>

namespace margelo::nitro::runtime {

using namespace margelo;
using namespace facebook;

class ReactNitroDispatcher;

/**
 Holds prepared JS
 */
struct PreparedJavaScript {
  std::shared_ptr<const jsi::PreparedJavaScript> preparedJS;
};

/**
 A JS Runtime exposed to Swift
 */
class JSRuntime {
public:
  JSRuntime();
  JSRuntime(JSRuntime&&) = default;
  JSRuntime& operator=(JSRuntime&&) = delete;
  ~JSRuntime();

  // Queues a full garbage collection, which blocks the runtime thread when run.
  void handleMemoryPressure();

  nitro::Result<PreparedJavaScript> prepareJavaScriptFromFile(const std::string& filePath);
  nitro::Result<std::string> runPreparedJavaScript(PreparedJavaScript preparedJS);
  nitro::Result<std::string> runJavaScriptFromFile(const std::string& filePath, const std::string& sourceURL);

private:
  void installStaticFramework();
  static std::shared_ptr<jsi::Buffer> loadFile(const std::string& filePath);

private:
  std::unique_ptr<facebook::hermes::HermesRuntime> _runtime;
  std::shared_ptr<ReactNitroDispatcher> _dispatcher;
  SHUnitCreator _pendingStaticFramework;
  std::exception_ptr _staticFrameworkError;
} SWIFT_NONCOPYABLE;

} // namespace margelo::nitro::runtime
