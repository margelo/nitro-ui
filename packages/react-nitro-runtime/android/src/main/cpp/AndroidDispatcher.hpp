#pragma once

#include <NitroModules/Dispatcher.hpp>
#include <fastjni/env.hpp>
#include <cstddef>
#include <memory>
#include <optional>
#include <vector>

namespace margelo::nitro::runtime {

using namespace margelo;
using namespace facebook;

/** Dispatches standalone runtime tasks to the main thread, with a checkpoint. */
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
  void setActive(bool active);

private:
  jsi::Runtime& getRuntime();
  void drainMicrotasks(jsi::Runtime& runtime) noexcept;

  const std::shared_ptr<nitro::Dispatcher> _uiDispatcher;

  // Only accessed on the main thread. JSRuntime owns the VM and invalidates this
  // borrow before teardown; retaining a Dispatcher never keeps the VM alive.
  jsi::Runtime* _runtime;
  size_t _entryDepth = 0;
  // Yoga's C callbacks borrow this binding for the duration of a JS entry.
  std::optional<margelo::fastjni::ThreadAttachment> _jniAttachment;
  bool _active = true;
  std::vector<std::function<void()>> _pending;
};

} // namespace margelo::nitro::runtime
