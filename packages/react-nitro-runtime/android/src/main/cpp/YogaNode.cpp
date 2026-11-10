#include "YogaNode.hpp"
#include <bit>
#include <cmath>
#include <cstdint>
#include <memory>
#include <stdexcept>

namespace margelo::nitro::renderer {
namespace {
  constexpr auto measureBinding = fj::bindMethod<YogaMeasure, "measure", jlong(jfloat, jint, jfloat, jint)>();
  constexpr auto peerConstructor = fj::bindConstructor<YogaNodePeer, jlong>();

  YGConfigRef layoutConfig() {
    // One Android Activity owns the display scale. Nodes share this process-lifetime
    // config, including while Java GC releases detached nodes on its cleanup thread.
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
YogaNode::YogaNode(ConstructionKey, fj::Env& env, fj::BorrowedRef<YogaMeasure::Native> measure)
    : _node(nullptr), _measure(measure ? env.newWeak(measure) : fj::WeakGlobalRef<YogaMeasure::Native>{}),
      _measureMethod(measureBinding.resolve(env).member) {
  _node = YGNodeNewWithConfig(layoutConfig());
  YGNodeSetContext(_node, this);
  if (measure)
    YGNodeSetMeasureFunc(_node, YogaNode::measure);
}
YogaNode::~YogaNode() {
  YGNodeFree(_node);
}
fj::LocalRef<YogaNodePeer::Native> YogaNode::create(fj::Env& env, fj::ClassRef<YogaNodePeer> clazz,
                                                fj::BorrowedRef<YogaMeasure::Native> measure) {
  auto state = std::make_shared<YogaNode>(ConstructionKey{}, env, measure);
  auto peer = fj::Peer<YogaNodePeer>::create(env, clazz, std::move(state), peerConstructor.resolve(env).member.getId());
  return std::move(peer).intoLocal();
}
jdouble YogaNode::pointerNative(fj::Env& env, fj::BorrowedRef<YogaNodePeer::Native> owner, jlong handle) {
  const auto state = fj::Peer<YogaNodePeer>::leaseFromNative(env, owner, handle);
  static_assert(sizeof(uintptr_t) <= sizeof(double));
  return std::bit_cast<double>(static_cast<uint64_t>(reinterpret_cast<uintptr_t>(state->_node)));
}
void YogaNode::markDirtyNative(fj::Env& env, fj::BorrowedRef<YogaNodePeer::Native> owner, jlong handle) {
  const auto state = fj::Peer<YogaNodePeer>::leaseFromNative(env, owner, handle);
  YGNodeMarkDirty(state->_node);
}
void YogaNode::readLayoutNative(fj::Env& env, fj::BorrowedRef<YogaNodePeer::Native> owner, jlong handle,
                               fj::BorrowedRef<jfloatArray> values) {
  const auto state = fj::Peer<YogaNodePeer>::leaseFromNative(env, owner, handle);
  const fj::PrimitiveArray<jfloat> array(env, values);
  if (array.size() != 5)
    throw std::invalid_argument("Expected five layout values.");
  const auto node = state->_node;
  const jfloat layout[5] = {
      YGNodeLayoutGetBorder(node, YGEdgeTop) + YGNodeLayoutGetPadding(node, YGEdgeTop),
      YGNodeLayoutGetBorder(node, YGEdgeRight) + YGNodeLayoutGetPadding(node, YGEdgeRight),
      YGNodeLayoutGetBorder(node, YGEdgeBottom) + YGNodeLayoutGetPadding(node, YGEdgeBottom),
      YGNodeLayoutGetBorder(node, YGEdgeLeft) + YGNodeLayoutGetPadding(node, YGEdgeLeft),
      YGNodeStyleGetOverflow(node) == YGOverflowHidden ? 1.0f : 0.0f,
  };
  array.writeRegion(0, layout);
}
YGSize YogaNode::measure(YGNodeConstRef node, float width, YGMeasureMode widthMode, float height, YGMeasureMode heightMode) {
  const auto self = static_cast<YogaNode*>(YGNodeGetContext(node));
  // Layout runs on the runtime's attached main thread. This C callback has no
  // environment parameter; borrow it once and pass it through the JNI work.
  JNIEnv* raw = nullptr;
  if (fj::fastjni_current_env(&raw) != JNI_OK || !raw)
    throw std::runtime_error("Yoga measurement requires an attached Java thread.");
  fj::Env env(raw);
  auto callback = env.lock(self->_measure);
  if (!callback)
    throw std::runtime_error("The text measurement owner was released.");
  const auto packed = static_cast<uint64_t>(self->_measureMethod(env, callback, width, static_cast<jint>(widthMode), height,
                                                               static_cast<jint>(heightMode)));
  return {std::bit_cast<float>(static_cast<uint32_t>(packed >> 32)), std::bit_cast<float>(static_cast<uint32_t>(packed))};
}
void YogaNode::registerNatives(fj::Env& env) {
  const auto clazz = env.findClass<YogaNodePeer>();
  const JNINativeMethod methods[] = {
      fj::nativeMethod<&YogaNode::create>("create"),
      fj::nativeMethod<&YogaNode::pointerNative>("pointerNative"),
      fj::nativeMethod<&YogaNode::markDirtyNative>("markDirtyNative"),
      fj::nativeMethod<&YogaNode::readLayoutNative>("readLayoutNative"),
  };
  fj::registerNatives(env, clazz, methods);
}
} // namespace margelo::nitro::renderer
