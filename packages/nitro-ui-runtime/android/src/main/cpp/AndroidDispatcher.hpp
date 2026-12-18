#pragma once

#include <NitroModules/Dispatcher.hpp>
#include <atomic>
#include <cstddef>
#include <memory>
#include <thread>
#include <vector>

namespace margelo::nitro::runtime {

using namespace margelo;
using namespace facebook;

/**
 * Dispatches standalone runtime tasks to the main thread, with a checkpoint. A runtime can be created on another
 * thread before the main thread adopts it; until then, only its creating thread may enter it.
 */
class AndroidDispatcher final : public nitro::Dispatcher, public std::enable_shared_from_this<AndroidDispatcher> {
public:
  explicit AndroidDispatcher(jsi::Runtime& runtime);

  void runSync(std::function<void()>&& function) override;
  void runAsync(std::function<void()>&& function) override;
  bool isOnDispatcher() override;
  void enterJS(jsi::Runtime& runtime) override;
  void leaveJS(jsi::Runtime& runtime) noexcept override;

  // Called on the main thread before the runtime is destroyed.
  void invalidate() noexcept;
  // Called on the main thread to take over a runtime created on another thread, after that thread finished with it.
  void moveToCurrentThread();
  void setActive(bool active);

private:
  jsi::Runtime& getRuntime();
  void drainMicrotasks(jsi::Runtime& runtime) noexcept;

  const std::shared_ptr<nitro::Dispatcher> _uiDispatcher;
  // The thread that runs JavaScript: the main thread, or the thread that created the runtime until it is adopted.
  std::atomic<std::thread::id> _thread;

  // Only accessed on the main thread. JSRuntime owns the VM and invalidates this
  // borrow before teardown; retaining a Dispatcher never keeps the VM alive.
  jsi::Runtime* _runtime;
  size_t _entryDepth = 0;
  bool _active = true;
  std::vector<std::function<void()>> _pending;
};

} // namespace margelo::nitro::runtime
