//
//  Dispatcher.cpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 22.07.24.
//

#include <NitroModulesCxx/Dispatcher.hpp>
#include <NitroModulesCxx/CommonGlobals.hpp>
#include <NitroModulesCxx/JSIConverter.hpp>
#include <NitroModulesCxx/JSIHelpers.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/NitroLogger.hpp>
#include <NitroModulesCxx/RuntimeData.hpp>

namespace margelo::nitro {

using namespace facebook;

// Identifies the weak reference to the Dispatcher in a jsi::Runtime's runtime data.
static constexpr jsi::UUID RUNTIME_DATA_UUID{0x98d1d247, 0x9aa3, 0x4f4f, 0xbf4a, 0xdecce3bd8dc1};

void Dispatcher::installRuntimeGlobalDispatcher(jsi::Runtime& runtime, std::shared_ptr<Dispatcher> dispatcher) {
  Logger::log(LogLevel::Info, TAG, "Installing global Dispatcher Holder into Runtime \"%s\"...", getRuntimeId(runtime).c_str());

  // Inject the dispatcher into Runtime global (runtime will hold a strong reference)
  jsi::Value dispatcherHolder = JSIConverter<std::shared_ptr<Dispatcher>>::toJSI(runtime, dispatcher);
  CommonGlobals::defineGlobal(runtime, KnownGlobalPropertyName::DISPATCHER, std::move(dispatcherHolder));

  // Store a weak reference in the Runtime's data
  RuntimeData::set(runtime, RUNTIME_DATA_UUID, std::weak_ptr<Dispatcher>(dispatcher));
}

std::shared_ptr<Dispatcher> Dispatcher::getRuntimeGlobalDispatcher(jsi::Runtime& runtime) {
  std::weak_ptr<Dispatcher>* weakDispatcher = RuntimeData::get<std::weak_ptr<Dispatcher>>(runtime, RUNTIME_DATA_UUID);
  if (weakDispatcher != nullptr) [[likely]] {
    std::shared_ptr<Dispatcher> strongDispatcher = weakDispatcher->lock();
    if (strongDispatcher) [[likely]] {
      // the weak reference we cached is still valid - return it!
      return strongDispatcher;
    }
  }

  // If it's the main/UI Thread, we can inject the Dispatcher now
  if (ThreadUtils::isUIThread()) {
    auto uiDispatcher = ThreadUtils::createUIThreadDispatcher();
    Dispatcher::installRuntimeGlobalDispatcher(runtime, uiDispatcher);
  }

  Logger::log(LogLevel::Warning, TAG, "Unknown Runtime (%s), looking for Dispatcher through JSI global lookup...",
              getRuntimeId(runtime).c_str());
  // 1. Get global.__nitroDispatcher
  jsi::Value dispatcherHolderValue = getRuntimeGlobalDispatcherHolder(runtime);
  // 2. Cast it to the jsi::Object
  std::shared_ptr<Dispatcher> dispatcher = JSIConverter<std::shared_ptr<Dispatcher>>::fromJSI(runtime, dispatcherHolderValue);
  // 3. Throw it in our cache and return
  RuntimeData::set(runtime, RUNTIME_DATA_UUID, std::weak_ptr<Dispatcher>(dispatcher));
  return dispatcher;
}

jsi::Value Dispatcher::getRuntimeGlobalDispatcherHolder(jsi::Runtime& runtime) {
  const jsi::PropNameID& dispatcherHolderPropName = CommonGlobals::getKnownGlobalPropertyName(runtime, KnownGlobalPropertyName::DISPATCHER);
  if (!runtime.global().hasProperty(runtime, dispatcherHolderPropName)) [[unlikely]] {
    throw std::runtime_error("The `jsi::Runtime` \"" + getRuntimeId(runtime) +
                             "\" does not support Callbacks or Promises because it does not have a `Dispatcher` installed!\n"
                             "To use Callbacks and Promises follow these steps;\n"
                             "1. Subclass `Dispatcher` with your implementation of `runAsync`/`runSync` for your Thread.\n"
                             "2. Call `Dispatcher::installRuntimeGlobalDispatcher(...)` with your `Runtime` and your `Dispatcher`.");
  }
  return runtime.global().getProperty(runtime, dispatcherHolderPropName);
}

} // namespace margelo::nitro
