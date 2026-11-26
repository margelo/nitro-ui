#pragma once

#include "core/renderer/starlight/layout/layout_object.h"
#include <NitroLayout/Layout.h>

namespace sl = lynx::starlight;

struct NLNode final : sl::LayoutObject {
  explicit NLNode(float pixelsPerPoint);
  void requestInitialFrame() {
    // Pixel rounding clears the new-layout bit if the solved frame is unchanged.
    if (is_layout_occurred) {
      is_layout_occurred = false;
      MarkHasNewLayout();
    }
  }

  sl::LayoutComputedStyle style;
  NLMeasureCallback measure = nullptr;
  void* measureContext = nullptr;
  NLFrameCallback applyFrame = nullptr;
  void* frameContext = nullptr;
  sl::Constraints previousConstraints;
};
