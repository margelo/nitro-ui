#pragma once
#include <fbjni/fbjni.h>
#include <yoga/Yoga.h>

namespace margelo::nitro::renderer {
class YogaNode final : public facebook::jni::HybridClass<YogaNode> {
public:
  static constexpr auto kJavaDescriptor = "Lcom/margelo/nitro/renderer/YogaNode;";
  static void registerNatives();
  static void setPointScaleFactor(double scale);
  ~YogaNode();

private:
  friend HybridBase;
  struct Measure : facebook::jni::JavaClass<Measure> {
    static constexpr auto kJavaDescriptor = "Lcom/margelo/nitro/renderer/YogaNode$Measure;";
  };
  explicit YogaNode(facebook::jni::alias_ref<Measure> measure);
  static facebook::jni::local_ref<jhybriddata> initHybrid(facebook::jni::alias_ref<jhybridobject>,
                                                          facebook::jni::alias_ref<Measure> measure);
  double pointerNative();
  void markDirtyNative();
  void setLayoutConstraintsNative(float width, float height);
  void readLayoutNative(facebook::jni::alias_ref<facebook::jni::JArrayFloat> values);
  static YGSize measure(YGNodeConstRef node, float width, YGMeasureMode widthMode, float height, YGMeasureMode heightMode);
  YGNodeRef _node;
  facebook::jni::weak_ref<Measure> _measure;
};
} // namespace margelo::nitro::renderer
