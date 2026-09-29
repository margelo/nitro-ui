#pragma once

#include <cstddef>
#include <cstdint>

namespace margelo::nitro {

enum class StringEncoding : uint8_t { ascii, utf8, utf16 };

// A synchronous, non-owning callback. The caller keeps the context alive and
// consumes the borrowed buffer before call() returns. No allocation is needed.
class StringBufferConsumer final {
public:
  using Callback = void (*)(void*, const void*, size_t, StringEncoding) noexcept;
  StringBufferConsumer(void* context, Callback callback) : _context(context), _callback(callback) {}

  void call(const void* data, size_t count, StringEncoding encoding) const noexcept {
    _callback(_context, data, count, encoding);
  }

private:
  void* _context;
  Callback _callback;
};

} // namespace margelo::nitro
