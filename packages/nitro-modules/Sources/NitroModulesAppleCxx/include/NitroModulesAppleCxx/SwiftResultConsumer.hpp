#pragma once

namespace margelo::nitro {

// Borrows one initialized Swift value synchronously. The caller owns the context
// and must catch C++ exceptions before this callback returns to Swift.
class SwiftResultConsumer final {
public:
  using Callback = void (*)(void*, const void*) noexcept;
  SwiftResultConsumer(void* context, Callback callback) : _context(context), _callback(callback) {}

  void call(const void* value) const noexcept { _callback(_context, value); }

private:
  void* _context;
  Callback _callback;
};

} // namespace margelo::nitro
