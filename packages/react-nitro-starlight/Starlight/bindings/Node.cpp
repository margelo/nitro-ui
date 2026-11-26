#include "Node.hpp"
#include <bit>
#include <cassert>
#include <cmath>

namespace {

const sl::LayoutConfigs& layoutConfig() {
  static const sl::LayoutConfigs config = [] {
    sl::LayoutConfigs result;
    lynx::base::Version version(4, 1);
    result.SetQuirksMode(version);
    result.SetTargetSDKVersion("4.1");
    return result;
  }();
  return config;
}

const sl::LayoutComputedStyle& defaultStyle() {
  static const sl::LayoutComputedStyle style = [] {
    sl::LayoutComputedStyle result(1.f);
    result.SetFlexDirection(sl::FlexDirectionType::kColumn);
    result.SetFlexShrink(0);
    result.SetAlignContent(sl::AlignContentType::kFlexStart);
    return result;
  }();
  return style;
}

static_assert(static_cast<int>(SLMeasureUndefined) == SLMeasureModeIndefinite);
static_assert(static_cast<int>(SLMeasureExactly) == SLMeasureModeDefinite);
static_assert(static_cast<int>(SLMeasureAtMost) == SLMeasureModeAtMost);

FloatSize measureView(void* context, const sl::Constraints& constraints, bool) {
  auto* node = static_cast<SLNode*>(context);
  const auto& horizontal = constraints[sl::kHorizontal];
  const auto& vertical = constraints[sl::kVertical];
  const auto widthMode = static_cast<SLConstraintMode>(horizontal.Mode());
  const auto heightMode = static_cast<SLConstraintMode>(vertical.Mode());
  const float width = widthMode == SLMeasureUndefined ? NAN : horizontal.Size();
  const float height = heightMode == SLMeasureUndefined ? NAN : vertical.Size();
  if (widthMode == SLMeasureExactly && heightMode == SLMeasureExactly) {
    return {width, height};
  }
  const SLSize size = node->measure(node->measureContext, width, widthMode, height, heightMode);
  return {size.width, size.height};
}

void apply(SLNode& node, const SLNode& root) {
  if (!node.IsDirty())
    return;

  // Starlight dirties the ancestor path when a descendant changes frame.
  // Read its result flag before acknowledging the node and descending.
  const bool changed = node.GetHasNewLayout();
  node.MarkUpdated();
  if (changed && node.applyFrame != nullptr) {
    const auto& frame = node.GetLayoutResult();
    const float x = &node == &root ? 0.f : frame.offset_.X();
    const float y = &node == &root ? 0.f : frame.offset_.Y();
    node.applyFrame(node.frameContext, x, y, frame.size_.width_, frame.size_.height_);
  }
  for (auto* child = node.FirstChild(); child; child = child->Next()) {
    apply(*static_cast<SLNode*>(child), root);
  }
}

} // namespace

SLNode::SLNode(float pixelsPerPoint) : LayoutObject(layoutConfig()), style(defaultStyle()) {
  style.SetPhysicalPixelsPerLayoutUnit(pixelsPerPoint);
  style.SetDisplay(sl::DisplayType::kFlex);
  style.SetDirection(sl::DirectionType::kLtr);
  style.SetBoxSizing(sl::BoxSizingType::kBorderBox);
  SetLayoutStyle(&style);
  SetContext(this);
  MarkDirty();
}

SLNodeRef SLCreate(float pixelsPerPoint) {
  return new SLNode(pixelsPerPoint);
}

void SLDestroy(SLNodeRef node) {
  if (auto* parent = node->ParentLayoutObject()) {
    parent->MarkDirty();
  }
  delete node;
}

void SLSetScale(SLNodeRef node, float pixelsPerPoint) {
  if (node->style.PhysicalPixelsPerLayoutUnit() == pixelsPerPoint)
    return;
  node->style.SetPhysicalPixelsPerLayoutUnit(pixelsPerPoint);
  node->MarkDirty();
}

void SLSetMeasureCallback(SLNodeRef node, void* context, SLMeasureCallback callback) {
  node->measureContext = context;
  node->measure = callback;
  node->SetSLMeasureFunc(callback ? measureView : nullptr);
  node->MarkDirty();
}

void SLSetFrameCallback(SLNodeRef node, void* context, SLFrameCallback callback) {
  node->frameContext = context;
  node->applyFrame = callback;
}

void SLMarkDirty(SLNodeRef node) {
  node->MarkDirty();
}
bool SLIsDirty(SLNodeRef node) {
  return node->IsDirty();
}

SLFrame SLGetFrame(SLNodeRef node) {
  const auto& frame = node->GetLayoutResult();
  return {frame.offset_.X(), frame.offset_.Y(), frame.size_.width_, frame.size_.height_};
}

SLInsets SLGetInsets(SLNodeRef node) {
  const auto& frame = node->GetLayoutResult();
  return {
      frame.padding_[sl::kTop] + frame.border_[sl::kTop],
      frame.padding_[sl::kRight] + frame.border_[sl::kRight],
      frame.padding_[sl::kBottom] + frame.border_[sl::kBottom],
      frame.padding_[sl::kLeft] + frame.border_[sl::kLeft],
  };
}

SLNodeRef SLNodeFromHandle(double pointerBits) {
  static_assert(sizeof(SLNodeRef) == sizeof(double));
  return std::bit_cast<SLNodeRef>(pointerBits);
}

SLNodeRef SLNullNode() {
  return nullptr;
}
SLNodeRef SLParent(SLNodeRef node) {
  return static_cast<SLNode*>(node->ParentLayoutObject());
}
SLNodeRef SLFirstChild(SLNodeRef node) {
  return static_cast<SLNode*>(node->FirstChild());
}
SLNodeRef SLNextSibling(SLNodeRef node) {
  return static_cast<SLNode*>(node->Next());
}
size_t SLChildCount(SLNodeRef node) {
  return node->GetChildCount();
}

void SLAppendChild(SLNodeRef parent, SLNodeRef child) {
  if (parent->LastChild() == child)
    return;
  if (auto* previous = SLParent(child))
    SLRemoveChild(previous, child);
  parent->AppendChild(child);
  parent->MarkDirty();
}

void SLInsertBefore(SLNodeRef parent, SLNodeRef child, SLNodeRef before) {
  const bool validReference = before != nullptr && before->parent() == parent;
#ifdef NITRO_DEBUG
  assert(validReference && "The reference node must belong to this parent");
#endif
  if (!validReference || child == before || child->Next() == before)
    return;
  if (auto* previous = SLParent(child))
    SLRemoveChild(previous, child);
  parent->InsertChildBefore(child, before);
  parent->MarkDirty();
}

void SLRemoveChild(SLNodeRef parent, SLNodeRef child) {
  if (child->parent() != parent)
    return;
  parent->RemoveChild(child);
  parent->MarkDirty();
  child->MarkDirty();
}

void SLSolve(SLNodeRef root, float width, float height) {
  sl::Constraints viewport;
  if (std::isfinite(width))
    viewport[sl::kHorizontal] = sl::OneSideConstraint::Definite(width);
  if (std::isfinite(height))
    viewport[sl::kVertical] = sl::OneSideConstraint::Definite(height);
  if (!root->IsDirty() && viewport == root->previousConstraints)
    return;
  root->previousConstraints = viewport;
  sl::Constraints constraints = viewport;
  if (!std::isfinite(width) || !std::isfinite(height)) {
    // Intrinsic portal roots use constraints supplied by their native view.
    root->UpdateConstraintsForViewport(constraints);
    if (std::isfinite(width))
      constraints[sl::kHorizontal] = viewport[sl::kHorizontal];
    if (std::isfinite(height))
      constraints[sl::kVertical] = viewport[sl::kVertical];
  }
  root->SetRoot(root);
  auto* box = root->GetBoxInfo();
  box->InitializeBoxInfo(constraints, *root, root->GetLayoutConfigs());
  root->ReLayoutWithConstraints(constraints);
}

void SLApplyLayout(SLNodeRef root) {
  apply(*root, *root);
}
