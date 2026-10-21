#pragma once

#include <CoreFoundation/CoreFoundation.h>
#include <NitroModulesCxx/Dispatcher.hpp>
#include <cstddef>
#include <memory>

namespace margelo::nitro::hermes {
class IdleGarbageCollector;
}

namespace facebook::hermes {
class HermesRuntime;
}

namespace margelo::nitro::runtime {

using namespace margelo;
using namespace facebook;

/** Dispatches standalone runtime tasks to the main thread, with a checkpoint. */
class ReactNitroDispatcher final : public nitro::Dispatcher, public std::enable_shared_from_this<ReactNitroDispatcher> {
public:
  explicit ReactNitroDispatcher(jsi::Runtime& runtime);
  ~ReactNitroDispatcher() override;

  // Call once after construction through shared_ptr, on the runtime thread.
  void enableIdleGarbageCollection(facebook::hermes::HermesRuntime& runtime);

  void runSync(std::function<void()>&& function) override;
  void runAsync(std::function<void()>&& function) override;
  bool isOnDispatcher() override;
  void enterJS(jsi::Runtime& runtime) override;
  void leaveJS(jsi::Runtime& runtime) noexcept override;

  // Called on the main thread before the runtime is destroyed.
  void invalidate() noexcept;

private:
  jsi::Runtime& getRuntime();
  void drainMicrotasks(jsi::Runtime& runtime) noexcept;
  void collectIdleGarbage() noexcept;
  void stopIdleGarbageCollection() noexcept;

  // Only accessed on the main thread. JSRuntime owns the VM and invalidates this
  // borrow before teardown; retaining a Dispatcher never keeps the VM alive.
  jsi::Runtime* _runtime;
  size_t _entryDepth = 0;
  std::unique_ptr<margelo::nitro::hermes::IdleGarbageCollector> _idleGC;
  CFRunLoopObserverRef _idleGCObserver = nullptr;
  bool _idleGCRequested = false;
  bool _collectingIdleGC = false;
};

} // namespace margelo::nitro::runtime
