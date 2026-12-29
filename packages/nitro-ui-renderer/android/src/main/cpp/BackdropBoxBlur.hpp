#pragma once
#include "BitmapPixels.hpp"
#include <fbjni/fbjni.h>

namespace margelo::nitro::renderer {
class BackdropBoxBlur final : public facebook::jni::JavaClass<BackdropBoxBlur> {
public:
  static constexpr auto kJavaDescriptor = "Lcom/margelo/nitro/renderer/BackdropBoxBlur;";
  static void registerNatives();

private:
  static void filter(facebook::jni::alias_ref<jclass>, facebook::jni::alias_ref<JBitmap> input, facebook::jni::alias_ref<JBitmap> output,
                     facebook::jni::alias_ref<facebook::jni::JArrayFloat> sigmas, jboolean vertical, jint inputX, jint inputY, jint width, jint height, jint left,
                     jint top, jint right, jint bottom, jint sides);
};
} // namespace margelo::nitro::renderer
