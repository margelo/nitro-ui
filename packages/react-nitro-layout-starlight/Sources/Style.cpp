#include "Node.hpp"
#include <array>
#include <cmath>

namespace {
sl::NLength pointsOrAuto(float value) {
  return std::isnan(value) ? sl::NLength::MakeAutoNLength() : sl::NLength::MakeUnitNLength(value);
}

sl::NLength gapLength(float points) {
  const float length = points > 0.f && std::isfinite(points) ? points : 0.f;
  return sl::NLength::MakeUnitNLength(length);
}

template <auto setter, typename T>
void set(NLNode& node, const T& value, bool reset = false) {
  if ((node.style.*setter)(value, reset))
    node.MarkDirty();
}

template <auto setter>
void setSizeBound(NLNode& node, float points) {
  const bool reset = !std::isfinite(points);
  const auto length = sl::NLength::MakeUnitNLength(points);
  set<setter>(node, length, reset);
}

using Style = sl::LayoutComputedStyle;
constexpr std::array wrapping = {sl::FlexWrapType::kNowrap, sl::FlexWrapType::kWrap, sl::FlexWrapType::kWrapReverse};
constexpr std::array insets = {&Style::SetLeft, &Style::SetRight, &Style::SetTop, &Style::SetBottom};
constexpr std::array margins = {&Style::SetMarginLeft, &Style::SetMarginRight, &Style::SetMarginTop, &Style::SetMarginBottom};
constexpr std::array padding = {&Style::SetPaddingLeft, &Style::SetPaddingRight, &Style::SetPaddingTop, &Style::SetPaddingBottom};
constexpr std::array borders = {&Style::SetBorderLeftWidth, &Style::SetBorderRightWidth, &Style::SetBorderTopWidth,
                                &Style::SetBorderBottomWidth};

static_assert(NLColumn == static_cast<int>(sl::FlexDirectionType::kColumn));
static_assert(NLRow == static_cast<int>(sl::FlexDirectionType::kRow));
static_assert(NLRowReverse == static_cast<int>(sl::FlexDirectionType::kRowReverse));
static_assert(NLColumnReverse == static_cast<int>(sl::FlexDirectionType::kColumnReverse));
static_assert(NLAlignAuto == static_cast<int>(sl::FlexAlignType::kAuto));
static_assert(NLAlignStretch == static_cast<int>(sl::FlexAlignType::kStretch));
static_assert(NLAlignStart == static_cast<int>(sl::FlexAlignType::kFlexStart));
static_assert(NLAlignEnd == static_cast<int>(sl::FlexAlignType::kFlexEnd));
static_assert(NLAlignCenter == static_cast<int>(sl::FlexAlignType::kCenter));
static_assert(NLAlignBaseline == static_cast<int>(sl::FlexAlignType::kBaseline));
static_assert(NLJustifyStart == static_cast<int>(sl::JustifyContentType::kFlexStart));
static_assert(NLJustifyCenter == static_cast<int>(sl::JustifyContentType::kCenter));
static_assert(NLJustifyEnd == static_cast<int>(sl::JustifyContentType::kFlexEnd));
static_assert(NLJustifySpaceBetween == static_cast<int>(sl::JustifyContentType::kSpaceBetween));
static_assert(NLJustifySpaceAround == static_cast<int>(sl::JustifyContentType::kSpaceAround));
static_assert(NLJustifySpaceEvenly == static_cast<int>(sl::JustifyContentType::kSpaceEvenly));
static_assert(NLAbsolute == static_cast<int>(sl::PositionType::kAbsolute));
static_assert(NLRelative == static_cast<int>(sl::PositionType::kRelative));
} // namespace

void NLSetWidth(NLNodeRef node, float points) {
  const auto length = pointsOrAuto(points);
  set<&Style::SetWidth>(*node, length);
}
void NLNode::updateHeight() {
  const auto* container = static_cast<NLNode*>(ParentLayoutObject());
  const bool fitsContent = std::isnan(height) && container != nullptr && container->scrolls;
  const auto length = fitsContent ? sl::NLength::MakeMaxContentNLength() : pointsOrAuto(height);
  set<&Style::SetHeight>(*this, length);
}
void NLSetHeight(NLNodeRef node, float points) {
  node->height = points;
  node->updateHeight();
}
void NLSetAspectRatio(NLNodeRef node, float ratio) {
  const bool reset = std::isnan(ratio);
  set<&Style::SetAspectRatio>(*node, ratio, reset);
}
void NLSetMinWidth(NLNodeRef node, float points) {
  setSizeBound<&Style::SetMinWidth>(*node, points);
}
void NLSetMaxWidth(NLNodeRef node, float points) {
  setSizeBound<&Style::SetMaxWidth>(*node, points);
}
void NLSetMaxWidthPercent(NLNodeRef node, float percent) {
  const auto length = sl::NLength::MakePercentageNLength(percent);
  set<&Style::SetMaxWidth>(*node, length);
}
void NLSetMinHeight(NLNodeRef node, float points) {
  setSizeBound<&Style::SetMinHeight>(*node, points);
}
void NLSetMaxHeight(NLNodeRef node, float points) {
  setSizeBound<&Style::SetMaxHeight>(*node, points);
}
void NLSetFlexGrow(NLNodeRef node, float value) {
  set<&Style::SetFlexGrow>(*node, value);
}
void NLSetFlexShrink(NLNodeRef node, float value) {
  set<&Style::SetFlexShrink>(*node, value);
}
void NLSetFlexBasis(NLNodeRef node, float points) {
  const auto length = pointsOrAuto(points);
  set<&Style::SetFlexBasis>(*node, length);
}
void NLSetFlexDirection(NLNodeRef node, NLFlexDirection direction) {
  set<&Style::SetFlexDirection>(*node, static_cast<sl::FlexDirectionType>(direction));
}
void NLSetFlexWrap(NLNodeRef node, NLFlexWrap wrap) {
  set<&Style::SetFlexWrap>(*node, wrapping[wrap]);
}
void NLSetRowGap(NLNodeRef node, float points) {
  const auto gap = gapLength(points);
  set<&Style::SetRowGap>(*node, gap);
}
void NLSetColumnGap(NLNodeRef node, float points) {
  const auto gap = gapLength(points);
  set<&Style::SetColumnGap>(*node, gap);
}
void NLSetJustifyContent(NLNodeRef node, NLJustification justification) {
  set<&Style::SetJustifyContent>(*node, static_cast<sl::JustifyContentType>(justification));
}
void NLSetAlignItems(NLNodeRef node, NLAlignment alignment) {
  set<&Style::SetAlignItems>(*node, static_cast<sl::FlexAlignType>(alignment));
}
void NLSetAlignSelf(NLNodeRef node, NLAlignment alignment) {
  set<&Style::SetAlignSelf>(*node, static_cast<sl::FlexAlignType>(alignment));
}
void NLSetPositionType(NLNodeRef node, NLPositionType type) {
  const auto position = type == NLAbsolute ? sl::PositionType::kAbsolute : sl::PositionType::kRelative;
  set<&Style::SetPosition>(*node, position);
}
void NLSetHidden(NLNodeRef node, bool hidden) {
  const auto display = hidden ? sl::DisplayType::kNone : sl::DisplayType::kFlex;
  set<&Style::SetDisplay>(*node, display);
}
// Starlight caps an auto height at the parent's, so the children of a scroll container size to their content instead.
void NLSetOverflow(NLNodeRef node, NLOverflow overflow) {
  const bool scrolls = overflow == NLOverflowScroll;
  if (node->scrolls == scrolls)
    return;
  node->scrolls = scrolls;
  for (auto* child = node->FirstChild(); child; child = child->Next())
    static_cast<NLNode*>(child)->updateHeight();
}

void NLSetInset(NLNodeRef node, NLEdge edge, float points) {
  const auto length = pointsOrAuto(points);
  if ((node->style.*insets[edge])(length, false))
    node->MarkDirty();
}
void NLSetMargin(NLNodeRef node, NLEdge edge, float points) {
  const auto length = pointsOrAuto(points);
  if ((node->style.*margins[edge])(length, false))
    node->MarkDirty();
}
void NLSetPadding(NLNodeRef node, NLEdge edge, float points) {
  const auto length = sl::NLength::MakeUnitNLength(points);
  if ((node->style.*padding[edge])(length, false))
    node->MarkDirty();
}
void NLSetBorder(NLNodeRef node, NLEdge edge, float points) {
  if ((node->style.*borders[edge])(points, false))
    node->MarkDirty();
}
