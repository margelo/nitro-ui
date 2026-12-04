#pragma once
#include <fbjni/fbjni.h>

namespace margelo::nitro::renderer {
class BackdropBoxBlur final : public facebook::jni::JavaClass<BackdropBoxBlur> {
public:
  static constexpr auto kJavaDescriptor = "Lcom/margelo/nitro/renderer/BackdropBoxBlur;";
  static void registerNatives();

private:
  static void filter(facebook::jni::alias_ref<jclass>, facebook::jni::alias_ref<facebook::jni::JArrayInt> pixels, jint width, jint height,
                     facebook::jni::alias_ref<facebook::jni::JArrayFloat> sigmas, jboolean vertical);
};
} // namespace margelo::nitro::renderer
