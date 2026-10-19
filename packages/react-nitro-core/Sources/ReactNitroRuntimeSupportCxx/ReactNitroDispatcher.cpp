#include <ReactNitroRuntimeSupportCxx/ReactNitroDispatcher.hpp>
#include <NitroModulesCxx/GlobalErrorHandler.hpp>
#include <NitroModulesCxx/ThreadUtils.hpp>
#include <dispatch/dispatch.h>

namespace react_nitro {

ReactNitroDispatcher::ReactNitroDispatcher(JSRuntimeContext context) : _context(std::move(context)) {}

void ReactNitroDispatcher::runSync(std::function<void()>&& function) {
  if (isOnDispatcher()) {
    _context.withJSEntry(std::move(function));
    return;
  }

  auto context = _context;
  __block std::exception_ptr error;
  dispatch_sync(dispatch_get_main_queue(), ^{
    try {
      context.withJSEntry(function);
    } catch (...) {
      error = std::current_exception();
    }
  });
  if (error != nullptr) {
    std::rethrow_exception(error);
  }
}

void ReactNitroDispatcher::runAsync(std::function<void()>&& function) {
  auto context = _context;
  auto task = std::move(function);
  // The block owns the callable and context until execution. The context can
  // outlive a reload, but must never enter the destroyed VM.
  dispatch_async(dispatch_get_main_queue(), ^{
    if (!context.isValid()) {
      return;
    }
    try {
      context.withJSEntry(task);
    } catch (...) {
      margelo::nitro::GlobalErrorHandler::reportError(margelo::nitro::ErrorSource::JSCallback, std::current_exception());
    }
  });
}

bool ReactNitroDispatcher::isOnDispatcher() {
  return margelo::nitro::ThreadUtils::isUIThread();
}

} // namespace react_nitro
