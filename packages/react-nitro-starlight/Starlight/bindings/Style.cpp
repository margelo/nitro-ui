#include "Node.hpp"
#include <array>
#include <cmath>

namespace {
sl::NLength pointsOrAuto(float value) {
  return std::isnan(value) ? sl::NLength::MakeAutoNLength() : sl::NLength::MakeUnitNLength(value);
}

template <auto setter, typename T>
void set(SLNode& node, const T& value) {
  if ((node.style.*setter)(value, false))
    node.MarkDirty();
}

using Style = sl::LayoutComputedStyle;
constexpr std::array insets = {&Style::SetLeft, &Style::SetRight, &Style::SetTop, &Style::SetBottom};
constexpr std::array margins = {&Style::SetMarginLeft, &Style::SetMarginRight, &Style::SetMarginTop, &Style::SetMarginBottom};
constexpr std::array padding = {&Style::SetPaddingLeft, &Style::SetPaddingRight, &Style::SetPaddingTop, &Style::SetPaddingBottom};
constexpr std::array borders = {&Style::SetBorderLeftWidth, &Style::SetBorderRightWidth, &Style::SetBorderTopWidth,
                                &Style::SetBorderBottomWidth};

static_assert(SLColumn == static_cast<int>(sl::FlexDirectionType::kColumn));
static_assert(SLRow == static_cast<int>(sl::FlexDirectionType::kRow));
static_assert(SLRowReverse == static_cast<int>(sl::FlexDirectionType::kRowReverse));
static_assert(SLColumnReverse == static_cast<int>(sl::FlexDirectionType::kColumnReverse));
static_assert(SLAlignAuto == static_cast<int>(sl::FlexAlignType::kAuto));
static_assert(SLAlignStretch == static_cast<int>(sl::FlexAlignType::kStretch));
static_assert(SLAlignStart == static_cast<int>(sl::FlexAlignType::kFlexStart));
static_assert(SLAlignEnd == static_cast<int>(sl::FlexAlignType::kFlexEnd));
static_assert(SLAlignCenter == static_cast<int>(sl::FlexAlignType::kCenter));
static_assert(SLAlignBaseline == static_cast<int>(sl::FlexAlignType::kBaseline));
static_assert(SLJustifyStart == static_cast<int>(sl::JustifyContentType::kFlexStart));
static_assert(SLJustifyCenter == static_cast<int>(sl::JustifyContentType::kCenter));
static_assert(SLJustifyEnd == static_cast<int>(sl::JustifyContentType::kFlexEnd));
static_assert(SLJustifySpaceBetween == static_cast<int>(sl::JustifyContentType::kSpaceBetween));
static_assert(SLJustifySpaceAround == static_cast<int>(sl::JustifyContentType::kSpaceAround));
static_assert(SLJustifySpaceEvenly == static_cast<int>(sl::JustifyContentType::kSpaceEvenly));
static_assert(SLAbsolute == static_cast<int>(sl::PositionType::kAbsolute));
static_assert(SLRelative == static_cast<int>(sl::PositionType::kRelative));
} // namespace

void SLSetWidth(SLNodeRef node, float points) {
  const auto length = pointsOrAuto(points);
  set<&Style::SetWidth>(*node, length);
}
void SLSetHeight(SLNodeRef node, float points) {
  const auto length = pointsOrAuto(points);
  set<&Style::SetHeight>(*node, length);
}
void SLSetFlexGrow(SLNodeRef node, float value) {
  set<&Style::SetFlexGrow>(*node, value);
}
void SLSetFlexShrink(SLNodeRef node, float value) {
  set<&Style::SetFlexShrink>(*node, value);
}
void SLSetFlexBasis(SLNodeRef node, float points) {
  const auto length = pointsOrAuto(points);
  set<&Style::SetFlexBasis>(*node, length);
}
void SLSetFlexDirection(SLNodeRef node, SLFlexDirection direction) {
  set<&Style::SetFlexDirection>(*node, static_cast<sl::FlexDirectionType>(direction));
}
void SLSetJustifyContent(SLNodeRef node, SLJustification justification) {
  set<&Style::SetJustifyContent>(*node, static_cast<sl::JustifyContentType>(justification));
}
void SLSetAlignItems(SLNodeRef node, SLAlignment alignment) {
  set<&Style::SetAlignItems>(*node, static_cast<sl::FlexAlignType>(alignment));
}
void SLSetAlignSelf(SLNodeRef node, SLAlignment alignment) {
  set<&Style::SetAlignSelf>(*node, static_cast<sl::FlexAlignType>(alignment));
}
void SLSetPositionType(SLNodeRef node, SLPositionType type) {
  set<&Style::SetPosition>(*node, static_cast<sl::PositionType>(type));
}
void SLSetInset(SLNodeRef node, SLEdge edge, float points) {
  const auto length = pointsOrAuto(points);
  if ((node->style.*insets[edge])(length, false))
    node->MarkDirty();
}
void SLSetMargin(SLNodeRef node, SLEdge edge, float points) {
  const auto length = pointsOrAuto(points);
  if ((node->style.*margins[edge])(length, false))
    node->MarkDirty();
}
void SLSetPadding(SLNodeRef node, SLEdge edge, float points) {
  const auto length = sl::NLength::MakeUnitNLength(points);
  if ((node->style.*padding[edge])(length, false))
    node->MarkDirty();
}
void SLSetBorder(SLNodeRef node, SLEdge edge, float points) {
  if ((node->style.*borders[edge])(points, false))
    node->MarkDirty();
}
