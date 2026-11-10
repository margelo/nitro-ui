#include "YogaNode.hpp"
#include <bit>
#include <cmath>
#include <cstdint>
#include <memory>
#include <stdexcept>

namespace margelo::nitro::renderer {
using namespace facebook::jni;
namespace {
  YGConfigRef layoutConfig() {
    // One Android Activity owns the display scale. Nodes share this process-lifetime
    // config, including while Java GC releases detached nodes on its finalizer thread.
    using Config = std::unique_ptr<YGConfig, decltype(&YGConfigFree)>;
    static const Config config(YGConfigNew(), YGConfigFree);
    return config.get();
  }
} // namespace
void YogaNode::setPointScaleFactor(double scale) {
  if (!std::isfinite(scale) || scale <= 0)
    throw std::invalid_argument("Display scale must be finite and positive.");
  YGConfigSetPointScaleFactor(layoutConfig(), static_cast<float>(scale));
}
YogaNode::YogaNode(alias_ref<Measure> measure) : _node(YGNodeNewWithConfig(layoutConfig())), _measure(make_weak(measure)) {
  YGNodeSetContext(_node, this);
  if (measure != nullptr)
    YGNodeSetMeasureFunc(_node, YogaNode::measure);
}
YogaNode::~YogaNode() {
  YGNodeFree(_node);
}
local_ref<YogaNode::jhybriddata> YogaNode::initHybrid(alias_ref<jhybridobject>, alias_ref<Measure> measure) {
  return makeCxxInstance(measure);
}
double YogaNode::pointerNative() {
  static_assert(sizeof(uintptr_t) == sizeof(double));
  return std::bit_cast<double>(reinterpret_cast<uintptr_t>(_node));
}
void YogaNode::markDirtyNative() {
  YGNodeMarkDirty(_node);
}
void YogaNode::setLayoutConstraintsNative(float width, float height) {
  if (std::isnan(width)) {
    YGNodeStyleSetWidthAuto(_node);
  } else {
    YGNodeStyleSetWidth(_node, width);
  }
  if (std::isnan(height)) {
    YGNodeStyleSetHeightAuto(_node);
  } else {
    YGNodeStyleSetHeight(_node, height);
  }
}
void YogaNode::readLayoutNative(alias_ref<JArrayFloat> values) {
  if (values->size() != 5)
    throw std::invalid_argument("Expected five layout values.");
  float layout[5] = {
      YGNodeLayoutGetBorder(_node, YGEdgeTop) + YGNodeLayoutGetPadding(_node, YGEdgeTop),
      YGNodeLayoutGetBorder(_node, YGEdgeRight) + YGNodeLayoutGetPadding(_node, YGEdgeRight),
      YGNodeLayoutGetBorder(_node, YGEdgeBottom) + YGNodeLayoutGetPadding(_node, YGEdgeBottom),
      YGNodeLayoutGetBorder(_node, YGEdgeLeft) + YGNodeLayoutGetPadding(_node, YGEdgeLeft),
      YGNodeStyleGetOverflow(_node) == YGOverflowHidden ? 1.0f : 0.0f,
  };
  values->setRegion(0, 5, layout);
}
YGSize YogaNode::measure(YGNodeConstRef node, float width, YGMeasureMode widthMode, float height, YGMeasureMode heightMode) {
  auto self = static_cast<YogaNode*>(YGNodeGetContext(node));
  auto callback = self->_measure.lockLocal();
  if (callback == nullptr)
    throw std::runtime_error("The text measurement owner was released.");
  static auto method = Measure::javaClassStatic()->getMethod<jlong(jfloat, jint, jfloat, jint)>("measure");
  auto packed = static_cast<uint64_t>(method(callback, width, widthMode, height, heightMode));
  return {std::bit_cast<float>(static_cast<uint32_t>(packed >> 32)), std::bit_cast<float>(static_cast<uint32_t>(packed))};
}
void YogaNode::registerNatives() {
  registerHybrid({makeNativeMethod("initHybrid", YogaNode::initHybrid), makeNativeMethod("pointerNative", YogaNode::pointerNative),
                  makeNativeMethod("markDirtyNative", YogaNode::markDirtyNative),
                  makeNativeMethod("setLayoutConstraintsNative", YogaNode::setLayoutConstraintsNative),
                  makeNativeMethod("readLayoutNative", YogaNode::readLayoutNative)});
}
} // namespace margelo::nitro::renderer
