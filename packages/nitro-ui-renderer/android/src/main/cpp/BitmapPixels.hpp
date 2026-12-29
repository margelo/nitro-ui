#pragma once
#include <android/bitmap.h>
#include <fbjni/fbjni.h>
#include <stdexcept>

namespace margelo::nitro::renderer {
struct JBitmap : facebook::jni::JavaClass<JBitmap> {
  static constexpr auto kJavaDescriptor = "Landroid/graphics/Bitmap;";
};

/** Locks an RGBA_8888 bitmap's pixels for the lifetime of this object. */
class BitmapPixels final {
public:
  BitmapPixels(JNIEnv* env, jobject bitmap) : _env(env), _bitmap(bitmap) {
    if (AndroidBitmap_getInfo(env, bitmap, &info) != ANDROID_BITMAP_RESULT_SUCCESS)
      throw std::runtime_error("Cannot read Android bitmap information.");
    if (info.format != ANDROID_BITMAP_FORMAT_RGBA_8888)
      throw std::invalid_argument("Expected an RGBA_8888 bitmap.");
    if (AndroidBitmap_lockPixels(env, bitmap, &data) != ANDROID_BITMAP_RESULT_SUCCESS)
      throw std::runtime_error("Cannot lock Android bitmap pixels.");
  }
  ~BitmapPixels() {
    AndroidBitmap_unlockPixels(_env, _bitmap);
  }
  BitmapPixels(const BitmapPixels&) = delete;
  BitmapPixels& operator=(const BitmapPixels&) = delete;

  AndroidBitmapInfo info{};
  void* data = nullptr;

private:
  JNIEnv* _env;
  jobject _bitmap;
};
} // namespace margelo::nitro::renderer
