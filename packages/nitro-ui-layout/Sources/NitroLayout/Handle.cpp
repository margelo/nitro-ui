#include <NitroLayout/Layout.h>
#include <bit>

NLNodeRef NLNodeFromHandle(double pointerBits) {
  static_assert(sizeof(NLNodeRef) == sizeof(double));
  return std::bit_cast<NLNodeRef>(pointerBits);
}

NLNodeRef NLNullNode() {
  return nullptr;
}
