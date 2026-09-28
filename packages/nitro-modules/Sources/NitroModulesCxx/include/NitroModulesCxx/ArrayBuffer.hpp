//
//  ArrayBuffer.hpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 14.07.24.
//

#pragma once

namespace margelo::nitro {
template <typename T, typename Enable>
struct JSIConverter;
} // namespace margelo::nitro

#include <NitroModulesCxx/BorrowingReference.hpp>
#include <NitroModulesCxx/Dispatcher.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <functional>
#include <jsi/jsi.h>
#include <memory>

namespace margelo::nitro {

using namespace facebook;

using DeleteFn = std::function<void()>;
class JSArrayBuffer;
using NativeArrayBuffer = std::shared_ptr<jsi::MutableBuffer>;

class ArrayBuffer;

/**
 * Represents a JS-based `ArrayBuffer`.
 *
 * While its underlying data might have been allocated on the native side (`NativeArrayBuffer`),
 * we only have a JS reference to the `ArrayBuffer` object so it is considered a "borrowed"-resource.
 *
 * `data()` and `size()` can only be accessed synchronously on the JS Runtime Thread.
 * If you want to access it elsewhere, copy the buffer first.
 *
 * If the JS ArrayBuffer (or its JS Runtime) have already been deleted, `data()` returns `nullptr`.
 */
class JSArrayBuffer final {
  friend JSIConverter<ArrayBuffer, void>;
public:
  explicit JSArrayBuffer(jsi::Runtime& runtime, BorrowingReference<jsi::ArrayBuffer>&& jsReference);
  JSArrayBuffer(const JSArrayBuffer&) = default;
  JSArrayBuffer(JSArrayBuffer&&) = default;
  JSArrayBuffer& operator=(const JSArrayBuffer&) = default;
  JSArrayBuffer& operator=(JSArrayBuffer&&) = default;
  bool operator==(const JSArrayBuffer& other) const;
  ~JSArrayBuffer() = default;
  
public:
  uint8_t* NULLABLE data() const [[clang::lifetimebound]];
  size_t size() const;
  
  NativeArrayBuffer asOwning() const;

private:
  std::reference_wrapper<jsi::Runtime> _runtime;
  BorrowingReference<jsi::ArrayBuffer> _jsReference;
#ifdef NITRO_DEBUG
  std::weak_ptr<Dispatcher> _dispatcher;
#endif
};

/**
 * Represents a raw byte buffer that can be read from-, and
 * written to- from both JavaScript and C++.
 * `ArrayBuffer` is not thread-safe and does not lock multi-thread access.
 *
 * `ArrayBuffer` can either be a `JSArrayBuffer`, or a `NativeArrayBuffer`.
 * - `NativeArrayBuffer`: Created from native (C++), and can either own the memory (`isOwner()`), or borrow it.
 * - `JSArrayBuffer`: Received from JS, and will only be alive for as long as the JS Runtime is actually alive.
 *
 * Also, an `ArrayBuffer` can either own its memory, or just borrow its memory.
 * - Owning = the `ArrayBuffer`'s `data()` is alive as long as the `ArrayBuffer` is alive.
 *   When this `ArrayBuffer` gets deleted, it will free the memory.
 * - Borrowed = the `ArrayBuffer`'s `data()` might be deleted at any point from an external source (e.g. the JS garbage collector).
 *   When this `ArrayBuffer` gets deleted, the memory will not be freed explicitly, as someone else owns it.
 */
class ArrayBuffer final {
  friend JSIConverter<ArrayBuffer, void>;
public:
  ArrayBuffer() = delete;
  ArrayBuffer(const ArrayBuffer&) = default;
  ArrayBuffer(ArrayBuffer&&) = default;
  ArrayBuffer& operator=(const ArrayBuffer&) = default;
  ArrayBuffer& operator=(ArrayBuffer&&) = default;
  /**
   * Compares buffer handle identity, not byte contents. Copies share identity;
   * separately created wrappers (including separate JS conversions) do not.
   */
  bool operator==(const ArrayBuffer& other) const;
  ~ArrayBuffer() = default;
  
  /* implicit */ ArrayBuffer(JSArrayBuffer&& jsBuffer);
  /* implicit */ ArrayBuffer(NativeArrayBuffer&& nativeBuffer);
  
public:
  /** Returns the bytes. May be nullptr for empty buffers or invalidated JS buffers. */
  uint8_t* NULLABLE data() const [[clang::lifetimebound]];
  size_t size() const SWIFT_PRIVATE;
  bool isOwner() const SWIFT_PRIVATE;
  ArrayBuffer asOwning() const;

public:
  /**
   * Create a new `NativeArrayBuffer` that wraps the given data (without copy) of the given size,
   * and calls `deleteFunc` in which `data` should be deleted.
   * Use `ArrayBuffer::empty()` when there are no bytes to wrap.
   */
  static ArrayBuffer wrap(uint8_t* NON_NULL data, size_t size, DeleteFn&& deleteFunc);
  /**
   * Create a new `NativeArrayBuffer` that copies the given data of the given size
   * into a newly allocated buffer.
   * `data` may be nullptr only when `size` is zero.
   */
  static ArrayBuffer copy(const uint8_t* NULLABLE data, size_t size);
  /**
   * Create a new `NativeArrayBuffer` that copies the given `std::vector`.
   */
  static ArrayBuffer copy(const std::vector<uint8_t>& data);
  /**
   * Create a new `NativeArrayBuffer` that copies the given `ArrayBuffer`.
   */
  static ArrayBuffer copy(const ArrayBuffer& buffer);
  /**
   * Create a new `NativeArrayBuffer` that moves the given `std::vector`.
   */
  static ArrayBuffer move(std::vector<uint8_t>&& data);
  /**
   * Create a new `NativeArrayBuffer` that allocates a new buffer of the given size.
   */
  static ArrayBuffer allocate(size_t size);
  /**
   * Create an owning, zero-length buffer without allocating byte storage.
   */
  static ArrayBuffer empty();
  
private:
  std::variant<JSArrayBuffer, NativeArrayBuffer> _impl;
};

} // namespace margelo::nitro

#include <NitroModulesCxx/JSIConverter+ArrayBuffer.hpp>
