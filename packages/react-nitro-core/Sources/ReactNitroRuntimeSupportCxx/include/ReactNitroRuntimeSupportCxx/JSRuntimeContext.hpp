#pragma once

#include <NitroModulesAppleCxx/Result.hpp>
#include <functional>
#include <jsi/jsi.h>
#include <memory>
#include <utility>
#include <vector>

namespace react_nitro {

/**
 * Tracks native entries into a standalone JS runtime. Copies share the entry
 * depth and an invalidatable runtime reference; they do not keep the VM alive.
 * Enter, leave, and invalidate must run on the runtime's thread.
 */
class JSRuntimeContext final {
public:
  explicit JSRuntimeContext(facebook::jsi::Runtime& runtime);

  // Capture while JS is running, then retain alongside a native event callback.
  static margelo::nitro::Result<JSRuntimeContext> captureCurrent() noexcept;

  margelo::nitro::Result<void> enter() const noexcept;
  void leave() const noexcept;
  bool isValid() const noexcept;
  void invalidate() const noexcept;

  template <typename Func>
  decltype(auto) withJSEntry(Func&& function) const {
    auto result = enter();
    if (result.hasError()) {
      std::rethrow_exception(result.error());
    }
    struct Entry {
      JSRuntimeContext context;
      ~Entry() { context.leave(); }
    } entry{*this};
    return std::invoke(std::forward<Func>(function));
  }

private:
  struct State;
  explicit JSRuntimeContext(std::shared_ptr<State> state);
  void drainMicrotasks() const noexcept;

  std::shared_ptr<State> _state;
  static thread_local std::vector<std::shared_ptr<State>> _entries;
};

} // namespace react_nitro
