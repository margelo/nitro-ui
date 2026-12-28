#include "Node.hpp"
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

static_assert(static_cast<int>(NLMeasureUndefined) == SLMeasureModeIndefinite);
static_assert(static_cast<int>(NLMeasureExactly) == SLMeasureModeDefinite);
static_assert(static_cast<int>(NLMeasureAtMost) == SLMeasureModeAtMost);

FloatSize measureView(void* context, const sl::Constraints& constraints, bool) {
  auto* node = static_cast<NLNode*>(context);
  const auto& horizontal = constraints[sl::kHorizontal];
  const auto& vertical = constraints[sl::kVertical];
  const auto widthMode = static_cast<NLConstraintMode>(horizontal.Mode());
  const auto heightMode = static_cast<NLConstraintMode>(vertical.Mode());
  const float width = widthMode == NLMeasureUndefined ? NAN : horizontal.Size();
  const float height = heightMode == NLMeasureUndefined ? NAN : vertical.Size();
  if (widthMode == NLMeasureExactly && heightMode == NLMeasureExactly) {
    return {width, height};
  }
  const NLSize size = node->measure(node->measureContext, width, widthMode, height, heightMode);
  return {size.width, size.height};
}

// Starlight's RoundToPixelGrid rounds each edge with plain roundf. Measured
// leaf sizes are exact pixel multiples, so both edges of a measured size share
// the same fractional offset and should always round in the same direction.
// Float arithmetic can straddle an exact half-pixel tie and round one edge
// down instead, shrinking measured text by a pixel. Rounding edges as a pure
// function of their absolute position keeps shared edges between siblings
// intact, and snapping near-ties up makes the rounding direction consistent
// for both edges despite float noise.
// TODO: Remove when Starlight preserves measured leaf sizes in RoundToPixelGrid.
// Upstream issue: https://github.com/lynx-family/lynx/issues/11496
double roundToPixel(double value, double scale) {
  const double scaled = value * scale;
  constexpr double tolerance = 0.001;
  const double floored = std::floor(scaled);
  const double fractional = scaled - floored;
  if (fractional > 0.5 - tolerance && fractional < 0.5 + tolerance)
    return floored + 1;
  return std::round(scaled);
}

float unroundedAbsoluteLeft(const NLNode& node) {
  auto* parent = node.ParentLayoutObject();
  if (parent == nullptr)
    return node.GetBoundLeftFrom(nullptr, sl::BoundType::kBorder, sl::BoundType::kBorder);
  return unroundedAbsoluteLeft(*static_cast<const NLNode*>(parent)) +
         node.GetBoundLeftFrom(parent, sl::BoundType::kBorder, sl::BoundType::kBorder);
}

float unroundedAbsoluteTop(const NLNode& node) {
  auto* parent = node.ParentLayoutObject();
  if (parent == nullptr)
    return node.GetBoundTopFrom(nullptr, sl::BoundType::kBorder, sl::BoundType::kBorder);
  return unroundedAbsoluteTop(*static_cast<const NLNode*>(parent)) +
         node.GetBoundTopFrom(parent, sl::BoundType::kBorder, sl::BoundType::kBorder);
}

struct AbsoluteEdges {
  float left, top, right, bottom;
};

// The solved border-box edges in layout units before pixel rounding,
// accumulated in the same top-down order Starlight uses.
AbsoluteEdges unroundedEdges(const NLNode& node) {
  const float left = unroundedAbsoluteLeft(node);
  const float top = unroundedAbsoluteTop(node);
  return {left, top, left + node.GetBorderBoundWidth(), top + node.GetBorderBoundHeight()};
}

NLFrame pixelFrame(NLNode& node, double scale) {
  const auto edges = unroundedEdges(node);
  const double left = roundToPixel(edges.left, scale);
  const double top = roundToPixel(edges.top, scale);
  const double width = roundToPixel(edges.right, scale) - left;
  const double height = roundToPixel(edges.bottom, scale) - top;
  double x = 0;
  double y = 0;
  if (auto* parent = node.ParentLayoutObject()) {
    const auto& parentNode = *static_cast<const NLNode*>(parent);
    x = left - roundToPixel(unroundedAbsoluteLeft(parentNode), scale);
    y = top - roundToPixel(unroundedAbsoluteTop(parentNode), scale);
  }
  return {
      static_cast<float>(x / scale),
      static_cast<float>(y / scale),
      static_cast<float>(width / scale),
      static_cast<float>(height / scale),
  };
}

NLInsets pixelInsets(NLNode& node, double scale) {
  const auto edges = unroundedEdges(node);
  const double left = roundToPixel(edges.left, scale);
  const double right = roundToPixel(edges.right, scale);
  const double top = roundToPixel(edges.top, scale);
  const double bottom = roundToPixel(edges.bottom, scale);
  // Starlight derives the rounded padding from the rounded absolute content
  // edges, so the border width cancels out of the combined inset. Rounding the
  // content edges with the same pure edge function keeps the measured content
  // size intact inside the padding.
  const double contentLeft = roundToPixel(edges.left + node.GetLayoutPaddingLeft() + node.GetLayoutBorderLeftWidth(), scale);
  const double contentRight = roundToPixel(edges.right - node.GetLayoutPaddingRight() - node.GetLayoutBorderRightWidth(), scale);
  const double contentTop = roundToPixel(edges.top + node.GetLayoutPaddingTop() + node.GetLayoutBorderTopWidth(), scale);
  const double contentBottom = roundToPixel(edges.bottom - node.GetLayoutPaddingBottom() - node.GetLayoutBorderBottomWidth(), scale);
  return {
      static_cast<float>((contentTop - top) / scale),
      static_cast<float>((right - contentRight) / scale),
      static_cast<float>((bottom - contentBottom) / scale),
      static_cast<float>((contentLeft - left) / scale),
  };
}

bool sameFrame(const NLFrame& a, const NLFrame& b) {
  return a.x == b.x && a.y == b.y && a.width == b.width && a.height == b.height;
}

bool sameInsets(const NLInsets& a, const NLInsets& b) {
  return a.top == b.top && a.right == b.right && a.bottom == b.bottom && a.left == b.left;
}

void apply(NLNode& node, const NLNode& root) {
  node.MarkUpdated();
  if (node.applyFrame != nullptr) {
    // Starlight's new-layout flag tracks its own rounded output, but the frame
    // sent to the view system is rounded independently above. The two can
    // diverge by a pixel near half-pixel ties, and a frame can also change for
    // a node Starlight considers unchanged when an ancestor shifted the
    // subtree by a fraction of a pixel. Compare the corrected output against
    // the last emitted values instead, like the Yoga provider's applied
    // frame, so emission follows exactly what the view system was told.
    const double scale = node.style.PhysicalPixelsPerLayoutUnit();
    const auto corrected = pixelFrame(node, scale);
    const NLFrame frame = {
        &node == &root ? 0.f : corrected.x,
        &node == &root ? 0.f : corrected.y,
        corrected.width,
        corrected.height,
    };
    const auto insets = pixelInsets(node, scale);
    if (!sameFrame(frame, node.appliedFrame) || !sameInsets(insets, node.appliedInsets)) {
      node.applyFrame(node.frameContext, frame.x, frame.y, frame.width, frame.height);
      node.appliedFrame = frame;
      node.appliedInsets = insets;
    }
  }
  // Dirty flags propagate towards the ancestors, not towards the descendants
  // that move with them, so the walk cannot prune clean subtrees.
  for (auto* child = node.FirstChild(); child; child = child->Next()) {
    apply(*static_cast<NLNode*>(child), root);
  }
}

void solve(NLNode& root, const sl::Constraints& viewport) {
  root.previousConstraints = viewport;
  const bool hasWidth = viewport[sl::kHorizontal].Mode() == SLMeasureModeDefinite;
  const bool hasHeight = viewport[sl::kVertical].Mode() == SLMeasureModeDefinite;
  sl::Constraints constraints = viewport;
  if (!hasWidth || !hasHeight) {
    // Intrinsic portal roots use constraints supplied by their native view.
    root.UpdateConstraintsForViewport(constraints);
    if (hasWidth)
      constraints[sl::kHorizontal] = viewport[sl::kHorizontal];
    if (hasHeight)
      constraints[sl::kVertical] = viewport[sl::kVertical];
  }
  root.SetRoot(&root);
  auto* box = root.GetBoxInfo();
  box->InitializeBoxInfo(constraints, root, root.GetLayoutConfigs());
  root.ReLayoutWithConstraints(constraints);
}

} // namespace

NLNode::NLNode(float pixelsPerPoint) : LayoutObject(layoutConfig()), style(defaultStyle()) {
  style.SetPhysicalPixelsPerLayoutUnit(pixelsPerPoint);
  style.SetDisplay(sl::DisplayType::kFlex);
  style.SetDirection(sl::DirectionType::kLtr);
  style.SetBoxSizing(sl::BoxSizingType::kBorderBox);
  SetLayoutStyle(&style);
  SetContext(this);
  MarkDirty();
}

NLNodeRef NLCreate(float pixelsPerPoint) {
  return new NLNode(pixelsPerPoint);
}

void NLDestroy(NLNodeRef node) {
  if (auto* parent = node->ParentLayoutObject()) {
    parent->MarkDirty();
  }
  delete node;
}

void NLSetScale(NLNodeRef node, float pixelsPerPoint) {
  if (node->style.PhysicalPixelsPerLayoutUnit() == pixelsPerPoint)
    return;
  node->style.SetPhysicalPixelsPerLayoutUnit(pixelsPerPoint);
  node->MarkDirty();
}

void NLSetMeasureCallback(NLNodeRef node, void* context, NLMeasureCallback callback) {
  node->measureContext = context;
  node->measure = callback;
  node->SetSLMeasureFunc(callback ? measureView : nullptr);
  node->MarkDirty();
}

void NLSetFrameCallback(NLNodeRef node, void* context, NLFrameCallback callback) {
  if (node->frameContext == context && node->applyFrame == callback)
    return;
  node->frameContext = context;
  node->applyFrame = callback;
  if (callback != nullptr)
    node->requestInitialFrame();
}

void NLMarkDirty(NLNodeRef node) {
  node->MarkDirty();
}
bool NLIsDirty(NLNodeRef node) {
  return node->IsDirty();
}

NLFrame NLGetFrame(NLNodeRef node) {
  return pixelFrame(*node, node->style.PhysicalPixelsPerLayoutUnit());
}

NLInsets NLGetInsets(NLNodeRef node) {
  return pixelInsets(*node, node->style.PhysicalPixelsPerLayoutUnit());
}

NLNodeRef NLParent(NLNodeRef node) {
  return static_cast<NLNode*>(node->ParentLayoutObject());
}
NLNodeRef NLFirstChild(NLNodeRef node) {
  return static_cast<NLNode*>(node->FirstChild());
}
NLNodeRef NLNextSibling(NLNodeRef node) {
  return static_cast<NLNode*>(node->Next());
}
size_t NLChildCount(NLNodeRef node) {
  return node->GetChildCount();
}

void NLAppendChild(NLNodeRef parent, NLNodeRef child) {
  if (parent->LastChild() == child)
    return;
  if (auto* previous = NLParent(child))
    NLRemoveChild(previous, child);
  parent->AppendChild(child);
  parent->MarkDirty();
  child->updateHeight();
}

void NLInsertBefore(NLNodeRef parent, NLNodeRef child, NLNodeRef before) {
  const bool validReference = before != nullptr && before->parent() == parent;
#ifdef NITRO_DEBUG
  assert(validReference && "The reference node must belong to this parent");
#endif
  if (!validReference || child == before || child->Next() == before)
    return;
  if (auto* previous = NLParent(child))
    NLRemoveChild(previous, child);
  parent->InsertChildBefore(child, before);
  parent->MarkDirty();
  child->updateHeight();
}

void NLRemoveChild(NLNodeRef parent, NLNodeRef child) {
  if (child->parent() != parent)
    return;
  parent->RemoveChild(child);
  parent->MarkDirty();
  child->MarkDirty();
  child->updateHeight();
}

void NLSolve(NLNodeRef root, float width, float height) {
  sl::Constraints viewport;
  if (std::isfinite(width))
    viewport[sl::kHorizontal] = sl::OneSideConstraint::Definite(width);
  if (std::isfinite(height))
    viewport[sl::kVertical] = sl::OneSideConstraint::Definite(height);
  root->hasViewport = true;
  if (!root->IsDirty() && viewport == root->previousConstraints)
    return;
  solve(*root, viewport);
}

void NLApplyLayout(NLNodeRef root) {
  apply(*root, *root);
}

void NLLayoutIfNeeded(NLNodeRef node) {
  auto* root = node;
  while (auto* parent = NLParent(root))
    root = parent;
  if (!root->hasViewport || !root->IsDirty())
    return;
  solve(*root, root->previousConstraints);
  apply(*root, *root);
}
