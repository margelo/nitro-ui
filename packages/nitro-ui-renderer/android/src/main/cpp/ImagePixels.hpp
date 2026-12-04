#pragma once
#include <fbjni/ByteBuffer.h>
#include <fbjni/fbjni.h>

namespace margelo::nitro::renderer {
struct JBitmap : facebook::jni::JavaClass<JBitmap> {
  static constexpr auto kJavaDescriptor = "Landroid/graphics/Bitmap;";
};

class ImagePixels : public facebook::jni::JavaClass<ImagePixels> {
public:
  static constexpr auto kJavaDescriptor = "Lcom/margelo/nitro/renderer/ImagePixels;";
  static void registerNatives();

private:
  static void importPixels(facebook::jni::alias_ref<jclass>, facebook::jni::alias_ref<JBitmap> bitmap,
                           facebook::jni::alias_ref<facebook::jni::JByteBuffer> bytes, jint red, jint green, jint blue, jint alpha,
                           jint pixelSize);
};
} // namespace margelo::nitro::renderer
