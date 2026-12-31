#include <NitroLayout/Layout.h>
#include <bit>
#include <cstdint>

NLNodeRef NLNodeFromHandle(double pointerBits) {
  // 32-bit pointers occupy the low half of the handle.
  const auto bits = std::bit_cast<std::uint64_t>(pointerBits);
  return reinterpret_cast<NLNodeRef>(static_cast<std::uintptr_t>(bits));
}

NLNodeRef NLNullNode() {
  return nullptr;
}
