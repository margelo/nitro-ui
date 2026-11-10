#pragma once
#include <fastjni/fastjni.hpp>
#include <yoga/Yoga.h>

namespace margelo::nitro::renderer {
namespace fj = margelo::fastjni;
using YogaNodePeer = fj::JavaClass<"Lcom/margelo/nitro/renderer/YogaNode$State;", fj::NativePeerClass>;
using YogaMeasure = fj::JavaClass<"Lcom/margelo/nitro/renderer/YogaNode$Measure;">;

class YogaNode final {
  class ConstructionKey {
    friend class YogaNode;
    explicit ConstructionKey() noexcept = default;
  };

public:
  static void registerNatives(fj::Env& env);
  static void setPointScaleFactor(double scale);
  YogaNode(ConstructionKey, fj::Env& env, fj::BorrowedRef<YogaMeasure::Native> measure);
  ~YogaNode();

private:
  static fj::LocalRef<YogaNodePeer::Native> create(fj::Env& env, fj::ClassRef<YogaNodePeer> clazz,
                                                fj::BorrowedRef<YogaMeasure::Native> measure);
  static jdouble pointerNative(fj::Env& env, fj::BorrowedRef<YogaNodePeer::Native> owner, jlong handle);
  static void markDirtyNative(fj::Env& env, fj::BorrowedRef<YogaNodePeer::Native> owner, jlong handle);
  static void readLayoutNative(fj::Env& env, fj::BorrowedRef<YogaNodePeer::Native> owner, jlong handle,
                               fj::BorrowedRef<jfloatArray> values);
  static YGSize measure(YGNodeConstRef node, float width, YGMeasureMode widthMode, float height, YGMeasureMode heightMode);
  YGNodeRef _node;
  fj::WeakGlobalRef<YogaMeasure::Native> _measure;
  fj::Method<jlong(jfloat, jint, jfloat, jint), YogaMeasure> _measureMethod;
};
} // namespace margelo::nitro::renderer

template <> struct margelo::fastjni::PeerTraits<margelo::nitro::renderer::YogaNodePeer> {
  using State = margelo::nitro::renderer::YogaNode;
};
