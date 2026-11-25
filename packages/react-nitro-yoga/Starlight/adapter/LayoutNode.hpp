#pragma once

#include <yoga/Yoga.h>

#include "core/renderer/starlight/layout/layout_object.h"
#include <array>
#include <cmath>

namespace sl = lynx::starlight;

struct EdgeValues {
  std::array<float, YGEdgeAll + 1> values;

  EdgeValues() {
    values.fill(NAN);
  }
  float resolve(YGEdge edge, bool rtl) const;
};

struct YGConfig {
  float scale = 1.f;
};

// Static Hermes, Swift and JNI all pass this same opaque pointer.
struct YGNode final : sl::LayoutObject {
  explicit YGNode(float scale);

  sl::LayoutComputedStyle style;
  void* nativeContext = nullptr;
  YGMeasureFunc nativeMeasure = nullptr;
  YGOverflow overflow = YGOverflowVisible;
  YGPositionType position = YGPositionTypeRelative;
  bool referenceBaseline = false;
  bool pendingFrame = true;
  float flex = NAN;
  float flexGrow = NAN;
  float flexShrink = NAN;
  EdgeValues margin;
  EdgeValues padding;
  EdgeValues border;
  EdgeValues inset;

  // The engine links siblings. The renderer reads children by increasing index.
  YGNode* cursor = nullptr;
  size_t cursorIndex = 0;
  YGNode* childAt(size_t index);

  void updateFlex();
  void applyEdges(const EdgeValues& edges);
  void setDirection(YGDirection direction);
  bool collectNewFrames();
  bool hasVisitedRoot = false;
  float previousOwnerWidth = NAN;
  float previousOwnerHeight = NAN;
  YGDirection previousDirection = YGDirectionLTR;
};
