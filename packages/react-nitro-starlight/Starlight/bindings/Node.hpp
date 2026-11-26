#pragma once

#include "core/renderer/starlight/layout/layout_object.h"
#include <starlight/Layout.h>

namespace sl = lynx::starlight;

struct SLNode final : sl::LayoutObject {
  explicit SLNode(float pixelsPerPoint);

  sl::LayoutComputedStyle style;
  SLMeasureCallback measure = nullptr;
  void* measureContext = nullptr;
  SLFrameCallback applyFrame = nullptr;
  void* frameContext = nullptr;
  sl::Constraints previousConstraints;
};
