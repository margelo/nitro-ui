//
//  JSRuntime.hpp
//  NitroUIRuntime
//
//  Created by Marc Rousavy on 17.09.26.
//

#pragma once

#include <NitroModules/Result.hpp>
#include <hermes/hermes.h>
#include <jsi/jsi.h>
#include <exception>
#include <functional>
#include <memory>
#include <string>
#include <swift/bridging>

namespace margelo::nitro::runtime {

using namespace margelo;
using namespace facebook;

class NitroUIDispatcher;

/**
 Holds prepared JS
 */
struct PreparedJavaScript {
  std::shared_ptr<const jsi::PreparedJavaScript> preparedJS;
};

/**
 A Hermes runtime with Nitro and the core HybridObjects installed.
 It has no UI bindings, so processes without a window, such as widget extensions, can host it.
 */
class JSRuntime {
public:
  /**
   `installBindings` runs inside the first JS entry, before Nitro is installed.
   `registerHybridClasses` runs after the core HybridClasses are registered.
   `staticFramework` is evaluated before the first script, if set.
   */
  JSRuntime(const std::function<void(facebook::hermes::HermesRuntime&)>& installBindings,
            const std::function<void()>& registerHybridClasses, SHUnitCreator staticFramework);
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
  std::shared_ptr<NitroUIDispatcher> _dispatcher;
  SHUnitCreator _pendingStaticFramework;
  std::exception_ptr _staticFrameworkError;
} SWIFT_NONCOPYABLE;

/** Creates a runtime without UI bindings, networking or a static framework. Register other modules before calling it. */
JSRuntime makeHeadlessRuntime();

} // namespace margelo::nitro::runtime
