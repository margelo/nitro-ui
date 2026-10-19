#pragma once

#include <NitroModulesCxx/Dispatcher.hpp>
#include <ReactNitroRuntimeSupportCxx/JSRuntimeContext.hpp>

namespace react_nitro {

/** Dispatches standalone runtime tasks to the main thread, with a checkpoint. */
class ReactNitroDispatcher final : public margelo::nitro::Dispatcher {
public:
  explicit ReactNitroDispatcher(JSRuntimeContext context);

  void runSync(std::function<void()>&& function) override;
  void runAsync(std::function<void()>&& function) override;
  bool isOnDispatcher() override;

private:
  JSRuntimeContext _context;
};

} // namespace react_nitro
