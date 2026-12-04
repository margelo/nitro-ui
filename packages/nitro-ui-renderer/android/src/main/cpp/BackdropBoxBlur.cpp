#include "BackdropBoxBlur.hpp"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <stdexcept>
#include <vector>

namespace margelo::nitro::renderer {
using namespace facebook::jni;
namespace {
  // Process premultiplied RGBA together so transparent pixels do not introduce a color fringe.
  using Pixel = float __attribute__((ext_vector_type(4)));

  struct Box {
    int radius;
    float edgeWeight;
    float inverseWeight;
  };

  Pixel unpack(uint32_t color) {
    const auto alpha = static_cast<float>(color >> 24);
    const Pixel rgba = {static_cast<float>((color >> 16) & 255), static_cast<float>((color >> 8) & 255), static_cast<float>(color & 255),
                        255.0f};
    return rgba * (alpha / 255.0f);
  }

  uint32_t byte(float value) {
    return static_cast<uint32_t>(std::clamp(value + 0.5f, 0.0f, 255.0f));
  }

  uint32_t pack(Pixel pixel) {
    const auto alpha = byte(pixel[3]);
    if (alpha == 0) return 0;
    const auto straight = pixel * (255.0f / pixel[3]);
    return (alpha << 24) | (byte(straight[0]) << 16) | (byte(straight[1]) << 8) | byte(straight[2]);
  }

  Box makeBox(float sigma) {
    const auto variance = sigma * sigma;
    // Three integer boxes of radius r have combined variance r(r + 1).
    const auto radius = static_cast<int>(std::sqrt(variance + 0.25f) - 0.5f);
    const auto fraction = std::clamp((variance - radius * (radius + 1)) / (2 * (radius + 1)), 0.0f, 1.0f);
    const auto size = 2 * radius + 1;
    // Blend neighboring normalized boxes by weighting just the two extra taps.
    const auto weight = fraction * size / (size + 2.0f - 2.0f * fraction);
    return {radius, weight, 1.0f / (size + 2.0f * weight)};
  }

  void pass(Pixel* pixels, Pixel* prefix, const Box* boxes, int width, int height, bool vertical, bool varyAlongLine) {
    const auto length = vertical ? height : width;
    const auto lines = vertical ? width : height;
    const auto stride = vertical ? width : 1;
    const auto nextLine = vertical ? 1 : width;
    for (int line = 0; line < lines; ++line) {
      auto* row = pixels + line * nextLine;
      prefix[0] = {};
      for (int position = 0; position < length; ++position) {
        prefix[position + 1] = prefix[position] + row[position * stride];
      }
      const auto head = row[0];
      const auto tail = row[(length - 1) * stride];
      for (int position = 0; position < length; ++position) {
        const auto& box = boxes[varyAlongLine ? position : line];
        if (box.radius == 0 && box.edgeWeight == 0.0f) continue;
        const auto left = position - box.radius;
        const auto right = position + box.radius + 1;
        const auto start = std::max(0, left);
        const auto end = std::min(length, right);
        const auto first = std::max(0, start - 1);
        const auto last = std::min(length, end + 1);
        const auto inside = prefix[end] - prefix[start] + head * static_cast<float>(start - left) + tail * static_cast<float>(right - end);
        const auto edges = (prefix[first + 1] - prefix[first]) + (prefix[last] - prefix[last - 1]);
        row[position * stride] = (inside + edges * box.edgeWeight) * box.inverseWeight;
      }
    }
  }
} // namespace

void BackdropBoxBlur::filter(alias_ref<jclass>, alias_ref<JArrayInt> pixels, jint width, jint height, alias_ref<JArrayFloat> sigmas,
                             jboolean vertical) {
  const auto gradient = vertical ? height : width;
  if (width <= 0 || height <= 0 || static_cast<int64_t>(width) * height != pixels->size() || sigmas->size() != gradient) {
    throw std::invalid_argument("Invalid backdrop blur dimensions.");
  }
  const auto size = pixels->size();
  // Reuse scratch space across blur views on the UI thread.
  thread_local std::vector<Pixel> samples;
  thread_local std::vector<Pixel> prefix;
  thread_local std::vector<float> spread;
  thread_local std::vector<Box> boxes;
  samples.resize(size);
  prefix.resize(std::max(width, height) + 1);
  spread.resize(gradient);
  boxes.resize(gradient);
  sigmas->getRegion(0, gradient, spread.data());
  std::transform(spread.begin(), spread.end(), boxes.begin(), makeBox);
  auto colors = pixels->pin();
  std::transform(colors.get(), colors.get() + size, samples.begin(), unpack);
  // Three fractional box passes per axis approximate a Gaussian in linear time.
  for (int iteration = 0; iteration < 3; ++iteration) {
    pass(samples.data(), prefix.data(), boxes.data(), width, height, vertical, true);
    pass(samples.data(), prefix.data(), boxes.data(), width, height, !vertical, false);
  }
  std::transform(samples.begin(), samples.end(), colors.get(), pack);
}

void BackdropBoxBlur::registerNatives() {
  javaClassStatic()->registerNatives({makeNativeMethod("filter", BackdropBoxBlur::filter)});
}
} // namespace margelo::nitro::renderer
