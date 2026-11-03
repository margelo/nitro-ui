#include "ImagePixels.hpp"
#include <android/bitmap.h>
#include <cstring>
#include <stdexcept>

namespace margelo::nitro::renderer {
using namespace facebook::jni;
namespace {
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
} // namespace

void ImagePixels::importPixels(alias_ref<jclass>, alias_ref<JBitmap> bitmap, alias_ref<JByteBuffer> bytes, jint red, jint green, jint blue,
                               jint alpha, jint pixelSize) {
  if ((pixelSize != 3 && pixelSize != 4) || red < 0 || red >= pixelSize || green < 0 || green >= pixelSize || blue < 0 ||
      blue >= pixelSize || alpha < -1 || alpha >= pixelSize)
    throw std::invalid_argument("Invalid image channel layout.");
  auto env = Environment::current();
  BitmapPixels target(env, bitmap.get());
  const auto capacity = env->GetDirectBufferCapacity(bytes.get());
  const auto source = static_cast<const uint8_t*>(env->GetDirectBufferAddress(bytes.get()));
  const auto expected = static_cast<uint64_t>(target.info.width) * target.info.height * pixelSize;
  if (source == nullptr || capacity < 0 || static_cast<uint64_t>(capacity) < expected)
    throw std::invalid_argument("Raw pixel buffer is too small or is not direct.");
  for (uint32_t y = 0; y < target.info.height; ++y) {
    auto row = static_cast<uint8_t*>(target.data) + y * target.info.stride;
    auto input = source + static_cast<size_t>(y) * target.info.width * pixelSize;
    if (pixelSize == 4 && red == 0 && green == 1 && blue == 2 && alpha == 3) {
      std::memcpy(row, input, static_cast<size_t>(target.info.width) * 4);
      continue;
    }
    for (uint32_t x = 0; x < target.info.width; ++x) {
      row[0] = input[red];
      row[1] = input[green];
      row[2] = input[blue];
      row[3] = alpha >= 0 ? input[alpha] : 255;
      row += 4;
      input += pixelSize;
    }
  }
}

void ImagePixels::registerNatives() {
  javaClassStatic()->registerNatives({makeNativeMethod("importPixels", ImagePixels::importPixels)});
}
} // namespace margelo::nitro::renderer
