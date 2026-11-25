#include "LayoutNode.hpp"
#include <algorithm>
#include <cstdlib>

namespace {
constexpr std::array physical = {YGEdgeLeft, YGEdgeTop, YGEdgeRight, YGEdgeBottom};
constexpr std::array marginSetters = {
    &sl::LayoutComputedStyle::SetMarginLeft, &sl::LayoutComputedStyle::SetMarginTop,
    &sl::LayoutComputedStyle::SetMarginRight, &sl::LayoutComputedStyle::SetMarginBottom};
constexpr std::array paddingSetters = {
    &sl::LayoutComputedStyle::SetPaddingLeft, &sl::LayoutComputedStyle::SetPaddingTop,
    &sl::LayoutComputedStyle::SetPaddingRight, &sl::LayoutComputedStyle::SetPaddingBottom};
constexpr std::array insetSetters = {
    &sl::LayoutComputedStyle::SetLeft, &sl::LayoutComputedStyle::SetTop,
    &sl::LayoutComputedStyle::SetRight, &sl::LayoutComputedStyle::SetBottom};
constexpr std::array borderSetters = {
    &sl::LayoutComputedStyle::SetBorderLeftWidth, &sl::LayoutComputedStyle::SetBorderTopWidth,
    &sl::LayoutComputedStyle::SetBorderRightWidth, &sl::LayoutComputedStyle::SetBorderBottomWidth};

sl::Direction physicalDirection(YGEdge edge, bool rtl) {
  switch (edge) {
    case YGEdgeLeft: return sl::kLeft;
    case YGEdgeRight: return sl::kRight;
    case YGEdgeTop: return sl::kTop;
    case YGEdgeBottom: return sl::kBottom;
    case YGEdgeStart: return rtl ? sl::kRight : sl::kLeft;
    case YGEdgeEnd: return rtl ? sl::kLeft : sl::kRight;
    default: std::abort();
  }
}

void setEdge(YGNode& node, EdgeValues& edges, YGEdge edge, float value) {
  edges.values[edge] = value;
  node.applyEdges(edges);
}
}

float EdgeValues::resolve(YGEdge edge, bool rtl) const {
  const bool horizontal = edge == YGEdgeLeft || edge == YGEdgeRight;
  if (horizontal) {
    const bool start = (edge == YGEdgeLeft) != rtl;
    const auto logical = start ? YGEdgeStart : YGEdgeEnd;
    if (std::isfinite(values[logical]) || values[logical] == INFINITY) return values[logical];
  }
  if (!std::isnan(values[edge])) return values[edge];
  const auto axis = horizontal ? YGEdgeHorizontal : YGEdgeVertical;
  if (!std::isnan(values[axis])) return values[axis];
  return values[YGEdgeAll];
}

void YGNode::applyEdges(const EdgeValues& edges) {
  bool changed = false;
  for (size_t i = 0; i < physical.size(); ++i) {
    float value = edges.resolve(physical[i], style.IsRtl());
    if (&edges == &inset) {
      const auto length = std::isnan(value) || position == YGPositionTypeStatic ?
          sl::NLength::MakeAutoNLength() : sl::NLength::MakeUnitNLength(value);
      changed |= (style.*insetSetters[i])(length, false);
    } else if (&edges == &margin) {
      if (std::isnan(value)) value = 0;
      const auto length = value == INFINITY ? sl::NLength::MakeAutoNLength() : sl::NLength::MakeUnitNLength(value);
      changed |= (style.*marginSetters[i])(length, false);
    } else if (&edges == &padding) {
      const float size = std::fmax(0.f, value);
      const auto length = sl::NLength::MakeUnitNLength(size);
      changed |= (style.*paddingSetters[i])(length, false);
    } else {
      const float size = std::fmax(0.f, value);
      changed |= (style.*borderSetters[i])(size, false);
    }
  }
  if (changed) MarkDirty();
}

void YGNodeStyleSetMargin(YGNodeRef node, YGEdge edge, float value) { setEdge(*node, node->margin, edge, value); }
void YGNodeStyleSetMarginAuto(YGNodeRef node, YGEdge edge) { setEdge(*node, node->margin, edge, INFINITY); }
void YGNodeStyleSetPadding(YGNodeRef node, YGEdge edge, float value) { setEdge(*node, node->padding, edge, value); }
void YGNodeStyleSetBorder(YGNodeRef node, YGEdge edge, float value) { setEdge(*node, node->border, edge, value); }
void YGNodeStyleSetPosition(YGNodeRef node, YGEdge edge, float value) { setEdge(*node, node->inset, edge, value); }

float YGNodeLayoutGetPadding(YGNodeConstRef node, YGEdge edge) {
  const auto direction = physicalDirection(edge, node->style.IsRtl());
  return node->GetLayoutResult().padding_[direction];
}
float YGNodeLayoutGetBorder(YGNodeConstRef node, YGEdge edge) {
  const auto direction = physicalDirection(edge, node->style.IsRtl());
  return node->GetLayoutResult().border_[direction];
}
