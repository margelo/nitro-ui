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
  using UTF16Support = bool (*)(void*) noexcept;
  StringBufferConsumer(void* context, Callback callback, UTF16Support utf16Support = nullptr)
      : _context(context), _callback(callback), _utf16Support(utf16Support) {}

  void call(const void* data, size_t count, StringEncoding encoding) const noexcept {
    _callback(_context, data, count, encoding);
  }

  bool supportsUTF16() const noexcept {
    return _utf16Support == nullptr || _utf16Support(_context);
  }

private:
  void* _context;
  Callback _callback;
  UTF16Support _utf16Support;
};

} // namespace margelo::nitro
