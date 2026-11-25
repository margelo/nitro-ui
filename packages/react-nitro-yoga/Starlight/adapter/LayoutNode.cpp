#include "LayoutNode.hpp"
#include <algorithm>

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

YGMeasureMode measureMode(SLMeasureMode mode) {
  switch (mode) {
    case SLMeasureModeDefinite: return YGMeasureModeExactly;
    case SLMeasureModeAtMost: return YGMeasureModeAtMost;
    case SLMeasureModeIndefinite: return YGMeasureModeUndefined;
  }
}

FloatSize measure(void* context, const sl::Constraints& constraints, bool) {
  auto* node = static_cast<YGNode*>(context);
  const auto& horizontal = constraints[sl::kHorizontal];
  const auto& vertical = constraints[sl::kVertical];
  const auto widthMode = measureMode(horizontal.Mode());
  const auto heightMode = measureMode(vertical.Mode());
  const float width = widthMode == YGMeasureModeUndefined ? NAN : horizontal.Size();
  const float height = heightMode == YGMeasureModeUndefined ? NAN : vertical.Size();
  if (widthMode == YGMeasureModeExactly && heightMode == YGMeasureModeExactly) {
    return {width, height};
  }
  const auto size = node->nativeMeasure(node, width, widthMode, height, heightMode);
  return {size.width, size.height};
}

bool sameConstraint(float previous, float next) {
  return previous == next || (std::isnan(previous) && std::isnan(next));
}

}

YGNode::YGNode(float scale) : LayoutObject(layoutConfig()), style(defaultStyle()) {
  style.SetPhysicalPixelsPerLayoutUnit(scale);
  style.SetDisplay(sl::DisplayType::kFlex);
  style.SetDirection(sl::DirectionType::kLtr);
  style.SetBoxSizing(sl::BoxSizingType::kBorderBox);
  SetLayoutStyle(&style);
  SetContext(this);
  MarkDirty();
}

YGConfigRef YGConfigNew() { return new YGConfig(); }
void YGConfigFree(YGConfigRef config) { delete config; }
void YGConfigSetPointScaleFactor(YGConfigRef config, float scale) { config->scale = scale; }

YGNodeRef YGNodeNew() { return new YGNode(1.f); }
YGNodeRef YGNodeNewWithConfig(YGConfigConstRef config) { return new YGNode(config->scale); }

YGNode* YGNode::childAt(size_t index) {
  const size_t count = GetChildCount();
  if (index >= count) return nullptr;
  if (cursor && index == cursorIndex + 1) {
    cursor = static_cast<YGNode*>(cursor->Next());
  } else if (cursor == nullptr || index != cursorIndex) {
    cursor = static_cast<YGNode*>(Find(static_cast<int>(index)));
  }
  cursorIndex = index;
  return cursor;
}

void YGNodeInsertChild(YGNodeRef parent, YGNodeRef child, size_t index) {
  auto* reference = parent->childAt(index);
  parent->InsertChildBefore(child, reference);
  parent->cursor = nullptr;
  child->setDirection(parent->style.IsRtl() ? YGDirectionRTL : YGDirectionLTR);
  child->pendingFrame = true;
  child->hasVisitedRoot = false;
  parent->MarkDirty();
}

void YGNodeRemoveChild(YGNodeRef parent, YGNodeRef child) {
  if (child->parent() != parent) return;
  parent->RemoveChild(child);
  parent->cursor = nullptr;
  child->MarkDirty();
  child->hasVisitedRoot = false;
  parent->MarkDirty();
}

void YGNodeFree(YGNodeRef node) {
  if (node == nullptr) return;
  if (auto* parent = static_cast<YGNode*>(node->parent())) {
    YGNodeRemoveChild(parent, node);
  }
  delete node;
}

void YGNodeFreeRecursive(YGNodeRef node) {
  if (node == nullptr) return;
  while (auto* first = static_cast<YGNode*>(node->FirstChild())) {
    YGNodeFreeRecursive(first);
  }
  YGNodeFree(node);
}

YGNodeRef YGNodeGetChild(YGNodeRef node, size_t index) { return node->childAt(index); }
size_t YGNodeGetChildCount(YGNodeConstRef node) { return const_cast<YGNode*>(node)->GetChildCount(); }
YGNodeRef YGNodeGetOwner(YGNodeRef node) { return static_cast<YGNode*>(node->parent()); }
void YGNodeSetContext(YGNodeRef node, void* context) { node->nativeContext = context; }
void* YGNodeGetContext(YGNodeConstRef node) { return node->nativeContext; }

void YGNodeSetMeasureFunc(YGNodeRef node, YGMeasureFunc func) {
  node->nativeMeasure = func;
  node->SetSLMeasureFunc(func ? measure : nullptr);
  node->MarkDirty();
}

void YGNodeMarkDirty(YGNodeRef node) { node->MarkDirty(); }
bool YGNodeIsDirty(YGNodeConstRef node) { return const_cast<YGNode*>(node)->IsDirty(); }

void YGNode::setDirection(YGDirection direction) {
  const auto value = direction == YGDirectionRTL ? sl::DirectionType::kRtl : sl::DirectionType::kLtr;
  if (style.SetDirection(value)) {
    applyEdges(margin);
    applyEdges(padding);
    applyEdges(border);
    applyEdges(inset);
    MarkDirty();
    for (auto* child = FirstChild(); child; child = child->Next()) {
      static_cast<YGNode*>(child)->setDirection(direction);
    }
  }
}

bool YGNode::collectNewFrames() {
  if (IsDirty()) {
    // A changed descendant must be reachable through the renderer's subtree gate.
    pendingFrame |= GetHasNewLayout();
    for (auto* child = FirstChild(); child; child = child->Next()) {
      pendingFrame |= static_cast<YGNode*>(child)->collectNewFrames();
    }
    MarkUpdated();
  }
  return pendingFrame;
}

void YGNodeCalculateLayout(YGNodeRef node, float width, float height, YGDirection direction) {
  const bool sameWidth = sameConstraint(node->previousOwnerWidth, width);
  const bool sameHeight = sameConstraint(node->previousOwnerHeight, height);
  if (node->hasVisitedRoot && !node->IsDirty() && sameWidth && sameHeight && node->previousDirection == direction) return;
  node->hasVisitedRoot = true;
  node->previousOwnerWidth = width;
  node->previousOwnerHeight = height;
  node->previousDirection = direction;
  node->setDirection(direction);
  node->SetRoot(node);
  sl::Constraints constraints;
  node->UpdateConstraintsForViewport(constraints);
  if (node->style.GetWidth().IsAuto() && std::isfinite(width)) {
    constraints[sl::kHorizontal] = sl::OneSideConstraint::Definite(width);
  }
  if (node->style.GetHeight().IsAuto() && std::isfinite(height)) {
    constraints[sl::kVertical] = sl::OneSideConstraint::Definite(height);
  }
  auto* box = node->GetBoxInfo();
  box->InitializeBoxInfo(constraints, *node, node->GetLayoutConfigs());
  node->ReLayoutWithConstraints(constraints);
  node->collectNewFrames();
}

bool YGNodeGetHasNewLayout(YGNodeConstRef node) { return node->pendingFrame; }
void YGNodeSetHasNewLayout(YGNodeRef node, bool value) { node->pendingFrame = value; }
float YGNodeLayoutGetLeft(YGNodeConstRef node) { return node->GetLayoutResult().offset_.X(); }
float YGNodeLayoutGetTop(YGNodeConstRef node) { return node->GetLayoutResult().offset_.Y(); }
float YGNodeLayoutGetWidth(YGNodeConstRef node) { return node->GetLayoutResult().size_.width_; }
float YGNodeLayoutGetHeight(YGNodeConstRef node) { return node->GetLayoutResult().size_.height_; }
bool YGNodeIsReferenceBaseline(YGNodeConstRef node) { return node->referenceBaseline; }
void YGNodeSetIsReferenceBaseline(YGNodeRef node, bool value) {
  node->referenceBaseline = value;
  node->MarkDirty();
}
