#include "LayoutNode.hpp"
#include <algorithm>
#include <cstdlib>

namespace {
sl::NLength dimension(float value) {
  return value >= 0 ? sl::NLength::MakeUnitNLength(value) : sl::NLength::MakeAutoNLength();
}

sl::FlexAlignType align(YGAlign value) {
  switch (value) {
    case YGAlignAuto: return sl::FlexAlignType::kAuto;
    case YGAlignFlexStart: return sl::FlexAlignType::kFlexStart;
    case YGAlignCenter: return sl::FlexAlignType::kCenter;
    case YGAlignFlexEnd: return sl::FlexAlignType::kFlexEnd;
    case YGAlignStretch: return sl::FlexAlignType::kStretch;
    case YGAlignBaseline: return sl::FlexAlignType::kBaseline;
    case YGAlignStart: return sl::FlexAlignType::kStart;
    case YGAlignEnd: return sl::FlexAlignType::kEnd;
    default: std::abort();
  }
}

sl::JustifyContentType justify(YGJustify value) {
  switch (value) {
    case YGJustifyAuto:
    case YGJustifyStart:
    case YGJustifyFlexStart: return sl::JustifyContentType::kFlexStart;
    case YGJustifyCenter: return sl::JustifyContentType::kCenter;
    case YGJustifyEnd:
    case YGJustifyFlexEnd: return sl::JustifyContentType::kFlexEnd;
    case YGJustifySpaceBetween: return sl::JustifyContentType::kSpaceBetween;
    case YGJustifySpaceAround: return sl::JustifyContentType::kSpaceAround;
    case YGJustifySpaceEvenly: return sl::JustifyContentType::kSpaceEvenly;
    case YGJustifyStretch: return sl::JustifyContentType::kStretch;
  }
}

sl::FlexDirectionType flexDirection(YGFlexDirection value) {
  switch (value) {
    case YGFlexDirectionColumn: return sl::FlexDirectionType::kColumn;
    case YGFlexDirectionColumnReverse: return sl::FlexDirectionType::kColumnReverse;
    case YGFlexDirectionRow: return sl::FlexDirectionType::kRow;
    case YGFlexDirectionRowReverse: return sl::FlexDirectionType::kRowReverse;
  }
}
}

void YGNodeStyleSetWidth(YGNodeRef node, float value) {
  const auto length = dimension(value);
  if (node->style.SetWidth(length)) node->MarkDirty();
}
void YGNodeStyleSetHeight(YGNodeRef node, float value) {
  const auto length = dimension(value);
  if (node->style.SetHeight(length)) node->MarkDirty();
}
void YGNodeStyleSetWidthAuto(YGNodeRef node) { YGNodeStyleSetWidth(node, NAN); }
void YGNodeStyleSetHeightAuto(YGNodeRef node) { YGNodeStyleSetHeight(node, NAN); }

void YGNode::updateFlex() {
  const float growDefault = flex > 0 ? flex : 0;
  const float shrinkDefault = flex < 0 ? -flex : 0;
  const float grow = std::isnan(flexGrow) ? growDefault : flexGrow;
  const float shrink = std::isnan(flexShrink) ? shrinkDefault : flexShrink;
  const auto basis = flex > 0 ? sl::NLength::MakeUnitNLength(0) : sl::NLength::MakeAutoNLength();
  bool changed = style.SetFlexGrow(grow);
  changed |= style.SetFlexShrink(shrink);
  changed |= style.SetFlexBasis(basis);
  if (changed) MarkDirty();
}
void YGNodeStyleSetFlex(YGNodeRef node, float value) {
  node->flex = value;
  node->updateFlex();
}
void YGNodeStyleSetFlexGrow(YGNodeRef node, float value) {
  node->flexGrow = value;
  node->updateFlex();
}
void YGNodeStyleSetFlexShrink(YGNodeRef node, float value) {
  node->flexShrink = value;
  node->updateFlex();
}
void YGNodeStyleSetFlexDirection(YGNodeRef node, YGFlexDirection value) {
  const auto direction = flexDirection(value);
  if (node->style.SetFlexDirection(direction)) node->MarkDirty();
}
void YGNodeStyleSetJustifyContent(YGNodeRef node, YGJustify value) {
  const auto alignment = justify(value);
  if (node->style.SetJustifyContent(alignment)) node->MarkDirty();
}
void YGNodeStyleSetAlignItems(YGNodeRef node, YGAlign value) {
  const auto alignment = align(value);
  if (node->style.SetAlignItems(alignment)) node->MarkDirty();
}
void YGNodeStyleSetAlignSelf(YGNodeRef node, YGAlign value) {
  const auto alignment = align(value);
  if (node->style.SetAlignSelf(alignment)) node->MarkDirty();
}
void YGNodeStyleSetOverflow(YGNodeRef node, YGOverflow value) {
  if (node->overflow == value) return;
  node->overflow = value;
  node->MarkDirty();
}
YGOverflow YGNodeStyleGetOverflow(YGNodeConstRef node) { return node->overflow; }

void YGNodeStyleSetPositionType(YGNodeRef node, YGPositionType value) {
  if (node->position == value) return;
  node->position = value;
  const auto position = value == YGPositionTypeAbsolute ? sl::PositionType::kAbsolute : sl::PositionType::kRelative;
  node->style.SetPosition(position);
  node->applyEdges(node->inset);
  node->MarkDirty();
}
