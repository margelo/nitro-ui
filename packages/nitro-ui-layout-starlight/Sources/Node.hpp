#pragma once

#include "core/renderer/starlight/layout/layout_object.h"
#include <NitroLayout/Layout.h>

namespace sl = lynx::starlight;

struct NLNode final : sl::LayoutObject {
  explicit NLNode(float pixelsPerPoint);
  void requestInitialFrame() {
    // Emission compares against the last sent frame, so a newly bound owner is
    // sent the current frame by invalidating what was never sent to it.
    appliedFrame.width = NAN;
  }
  void updateHeight();

  sl::LayoutComputedStyle style;
  sl::NLength height = sl::NLength::MakeAutoNLength();
  bool scrolls = false;
  NLMeasureCallback measure = nullptr;
  void* measureContext = nullptr;
  NLFrameCallback applyFrame = nullptr;
  void* frameContext = nullptr;
  NLFrame appliedFrame = {0, 0, NAN, 0};
  NLInsets appliedInsets = {NAN, 0, 0, 0};
  // The viewport of the last solve with this node as the root.
  bool hasViewport = false;
  sl::Constraints previousConstraints;
};
