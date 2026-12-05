#include "ImagePixels.hpp"
#include <android/bitmap.h>
#include <android/hardware_buffer.h>
#include <android/hardware_buffer_jni.h>
#include <cstring>
#include <memory>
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

local_ref<JHardwareBuffer> ImagePixels::copyToGraphicsBuffer(alias_ref<jclass>, alias_ref<JBitmap> bitmap, jboolean opaque) {
  auto env = Environment::current();
  BitmapPixels source(env, bitmap.get());
  AHardwareBuffer_Desc request{};
  request.width = source.info.width;
  request.height = source.info.height;
  request.layers = 1;
  // Without an alpha channel the renderer skips blending, as it does for heap pixels without alpha.
  request.format = opaque ? AHARDWAREBUFFER_FORMAT_R8G8B8X8_UNORM : AHARDWAREBUFFER_FORMAT_R8G8B8A8_UNORM;
  request.usage = AHARDWAREBUFFER_USAGE_CPU_WRITE_RARELY | AHARDWAREBUFFER_USAGE_GPU_SAMPLED_IMAGE;
  AHardwareBuffer* allocated = nullptr;
  if (AHardwareBuffer_allocate(&request, &allocated) != 0) return nullptr;
  std::unique_ptr<AHardwareBuffer, decltype(&AHardwareBuffer_release)> buffer(allocated, AHardwareBuffer_release);
  void* pixels = nullptr;
  if (AHardwareBuffer_lock(buffer.get(), AHARDWAREBUFFER_USAGE_CPU_WRITE_RARELY, -1, nullptr, &pixels) != 0) return nullptr;
  // The allocator can pad rows. It reports the stride it chose in pixels.
  AHardwareBuffer_Desc layout{};
  AHardwareBuffer_describe(buffer.get(), &layout);
  const auto rowBytes = static_cast<size_t>(source.info.width) * 4;
  for (uint32_t y = 0; y < source.info.height; ++y) {
    auto row = static_cast<uint8_t*>(pixels) + static_cast<size_t>(y) * layout.stride * 4;
    auto input = static_cast<const uint8_t*>(source.data) + static_cast<size_t>(y) * source.info.stride;
    std::memcpy(row, input, rowBytes);
  }
  if (AHardwareBuffer_unlock(buffer.get(), nullptr) != 0) return nullptr;
  // The Java object holds its own reference to the buffer.
  auto wrapped = AHardwareBuffer_toHardwareBuffer(env, buffer.get());
  return adopt_local(static_cast<JHardwareBuffer::javaobject>(wrapped));
}

void ImagePixels::registerNatives() {
  javaClassStatic()->registerNatives({
    makeNativeMethod("importPixels", ImagePixels::importPixels),
    makeNativeMethod("copyToGraphicsBuffer", ImagePixels::copyToGraphicsBuffer),
  });
}
} // namespace margelo::nitro::renderer
