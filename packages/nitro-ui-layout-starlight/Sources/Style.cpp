#include "Node.hpp"
#include <array>
#include <cmath>

namespace {
sl::NLength layoutLength(float value, NLLengthUnit unit) {
  return unit == NLPercent ? sl::NLength::MakePercentageNLength(value) : sl::NLength::MakeUnitNLength(value);
}

sl::NLength lengthOrAuto(float value, NLLengthUnit unit) {
  return std::isnan(value) ? sl::NLength::MakeAutoNLength() : layoutLength(value, unit);
}

sl::NLength gapLength(float value, NLLengthUnit unit) {
  const float length = value > 0.f && std::isfinite(value) ? value : 0.f;
  return layoutLength(length, unit);
}

template <auto setter, typename T>
void set(NLNode& node, const T& value, bool reset = false) {
  if ((node.style.*setter)(value, reset))
    node.MarkDirty();
}

template <auto setter>
void setSizeBound(NLNode& node, float value, NLLengthUnit unit) {
  const bool reset = !std::isfinite(value);
  const auto length = layoutLength(value, unit);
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

void NLSetWidth(NLNodeRef node, float value, NLLengthUnit unit) {
  node->width = lengthOrAuto(value, unit);
  node->updateSize();
}
// Starlight caps an auto size at the parent's, so the children of a scroll container size to their content along
// its scroll axis, its flex direction, instead.
void NLNode::updateSize() {
  const auto* container = static_cast<NLNode*>(ParentLayoutObject());
  const bool scrolls = container != nullptr && container->scrolls;
  const auto direction = scrolls ? container->style.GetFlexDirection() : sl::FlexDirectionType::kColumn;
  const bool horizontal = direction == sl::FlexDirectionType::kRow || direction == sl::FlexDirectionType::kRowReverse;
  const auto fit = [scrolls](const sl::NLength& length, bool scrollAxis) {
    return scrolls && scrollAxis && length.IsAuto() ? sl::NLength::MakeMaxContentNLength() : length;
  };
  set<&Style::SetWidth>(*this, fit(width, horizontal));
  set<&Style::SetHeight>(*this, fit(height, !horizontal));
}
void NLSetHeight(NLNodeRef node, float value, NLLengthUnit unit) {
  node->height = lengthOrAuto(value, unit);
  node->updateSize();
}
void NLSetAspectRatio(NLNodeRef node, float ratio) {
  const bool reset = std::isnan(ratio);
  set<&Style::SetAspectRatio>(*node, ratio, reset);
}
void NLSetMinWidth(NLNodeRef node, float value, NLLengthUnit unit) {
  setSizeBound<&Style::SetMinWidth>(*node, value, unit);
}
void NLSetMaxWidth(NLNodeRef node, float value, NLLengthUnit unit) {
  setSizeBound<&Style::SetMaxWidth>(*node, value, unit);
}
void NLSetMinHeight(NLNodeRef node, float value, NLLengthUnit unit) {
  setSizeBound<&Style::SetMinHeight>(*node, value, unit);
}
void NLSetMaxHeight(NLNodeRef node, float value, NLLengthUnit unit) {
  setSizeBound<&Style::SetMaxHeight>(*node, value, unit);
}
void NLSetFlexGrow(NLNodeRef node, float value) {
  set<&Style::SetFlexGrow>(*node, value);
}
void NLSetFlexShrink(NLNodeRef node, float value) {
  set<&Style::SetFlexShrink>(*node, value);
}
void NLSetFlexBasis(NLNodeRef node, float points) {
  const auto length = lengthOrAuto(points, NLPoint);
  set<&Style::SetFlexBasis>(*node, length);
}
void NLSetFlexDirection(NLNodeRef node, NLFlexDirection direction) {
  set<&Style::SetFlexDirection>(*node, static_cast<sl::FlexDirectionType>(direction));
  if (!node->scrolls)
    return;
  for (auto* child = node->FirstChild(); child; child = child->Next())
    static_cast<NLNode*>(child)->updateSize();
}
void NLSetFlexWrap(NLNodeRef node, NLFlexWrap wrap) {
  set<&Style::SetFlexWrap>(*node, wrapping[wrap]);
}
void NLSetRowGap(NLNodeRef node, float value, NLLengthUnit unit) {
  const auto gap = gapLength(value, unit);
  set<&Style::SetRowGap>(*node, gap);
}
void NLSetColumnGap(NLNodeRef node, float value, NLLengthUnit unit) {
  const auto gap = gapLength(value, unit);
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
// The children of a scroll container size to their content along its scroll axis; see NLNode::updateSize.
void NLSetOverflow(NLNodeRef node, NLOverflow overflow) {
  const bool scrolls = overflow == NLOverflowScroll;
  if (node->scrolls == scrolls)
    return;
  node->scrolls = scrolls;
  for (auto* child = node->FirstChild(); child; child = child->Next())
    static_cast<NLNode*>(child)->updateSize();
}

void NLSetInset(NLNodeRef node, NLEdge edge, float value, NLLengthUnit unit) {
  const auto length = lengthOrAuto(value, unit);
  if ((node->style.*insets[edge])(length, false))
    node->MarkDirty();
}
void NLSetMargin(NLNodeRef node, NLEdge edge, float value, NLLengthUnit unit) {
  const auto length = lengthOrAuto(value, unit);
  if ((node->style.*margins[edge])(length, false))
    node->MarkDirty();
}
void NLSetPadding(NLNodeRef node, NLEdge edge, float value, NLLengthUnit unit) {
  const auto length = layoutLength(value, unit);
  if ((node->style.*padding[edge])(length, false))
    node->MarkDirty();
}
void NLSetBorder(NLNodeRef node, NLEdge edge, float points) {
  if ((node->style.*borders[edge])(points, false))
    node->MarkDirty();
}
