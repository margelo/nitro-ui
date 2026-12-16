#pragma once

#include <NitroLayout/Layout.h>

#ifdef __cplusplus
extern "C" {
#endif

#if defined(__ELF__)
#pragma GCC visibility push(hidden)
#endif

// The size in points of the picture a view shows, or 0 × 0 while it is unknown. The native view owns it next to its
// node, so the layout engine can read it without calling into Swift or Kotlin.
typedef struct NLNaturalSize {
  float width, height;
  // Whether a layout pass took a dimension of the view from this size.
  bool sizesLayout;
} NLNaturalSize;

// Fills the dimensions that the style of `node` leaves open from `size`, which has to outlive the node.
// A fixed dimension decides the other one through the aspect ratio. Without a fixed dimension the view gets the natural
// size, scaled down to the space it has. An unknown size leaves the open dimensions at 0.
void NLBindNaturalSize(NLNodeRef node, NLNaturalSize* size);
// Changes the size bound to `node`. The node becomes dirty only if its layout depends on the size.
void NLUpdateNaturalSize(NLNodeRef node, NLNaturalSize* size, float width, float height);

#if defined(__ELF__)
#pragma GCC visibility pop
#endif

#ifdef __cplusplus
}
#endif
