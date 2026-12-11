#include "BackdropBoxBlur.hpp"
#include "BitmapPixels.hpp"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <stdexcept>
#include <vector>

namespace margelo::nitro::renderer {
using namespace facebook::jni;
namespace {
  // Premultiplied RGBA with 8 extra fractional bits, so rounding between passes stays far below one step.
  using Channels = uint16_t __attribute__((ext_vector_type(4)));
  using Sum = uint32_t __attribute__((ext_vector_type(4)));
  using Bytes = uint8_t __attribute__((ext_vector_type(4)));

  // A box of 2 * radius + 1 taps of weight `inside` and one tap of weight `edge` just outside each end, in
  // 16-bit fixed point. The weights add up to exactly 65536, so no pass brightens or darkens the image, and a
  // weighted sum of 16-bit values stays below 2^32.
  struct Box {
    int radius;
    uint32_t inside;
    uint32_t edge;
  };

  Box makeBox(float sigma) {
    const auto variance = sigma * sigma;
    // Three integer boxes of radius r have combined variance r(r + 1).
    const auto radius = static_cast<int>(std::sqrt(variance + 0.25f) - 0.5f);
    const auto fraction = std::clamp((variance - radius * (radius + 1)) / (2 * (radius + 1)), 0.0f, 1.0f);
    const auto size = 2 * radius + 1;
    // Blend neighboring normalized boxes by weighting just the two extra taps.
    const auto weight = fraction * size / (size + 2.0f - 2.0f * fraction);
    // An even inside weight leaves an even remainder for the two edge taps.
    const auto inside = static_cast<uint32_t>(65536.0f / (size + 2.0f * weight) / 2.0f) * 2;
    return {radius, inside, (65536 - inside * size) / 2};
  }

  Sum widen(Channels value) {
    return __builtin_convertvector(value, Sum);
  }

  Channels weigh(Sum inside, Sum edges, const Box& box) {
    return __builtin_convertvector((inside * box.inside + edges * box.edge + 32768) >> 16, Channels);
  }

  // Blurs each row with its own box. The row is first copied with `radius + 1` repeats of its end pixels on
  // both sides, so the blur does not fade at the border, and the box sum then runs along it.
  void filterRows(Channels* image, int width, int height, const Box* boxes, std::vector<Channels>& line) {
    for (int y = 0; y < height; ++y) {
      const auto& box = boxes[y];
      const auto reach = box.radius + 1;
      line.resize(width + 2 * reach);
      auto* row = image + static_cast<size_t>(y) * width;
      std::fill(line.begin(), line.begin() + reach, row[0]);
      std::copy(row, row + width, line.begin() + reach);
      std::fill(line.begin() + reach + width, line.end(), row[width - 1]);
      // `center` points at the extended copy of row[x].
      const auto* center = line.data() + reach;
      Sum sum = 0;
      for (int offset = -box.radius; offset <= box.radius; ++offset) sum += widen(center[offset]);
      for (int x = 0; x < width; ++x, ++center) {
        const auto entering = widen(center[box.radius + 1]);
        row[x] = weigh(sum, widen(center[-box.radius - 1]) + entering, box);
        sum += entering - widen(center[-box.radius]);
      }
    }
  }

  // Blurs columns with a box per output row, a strip of columns at a time so that memory is read row by row.
  // Prefix sums make each box two lookups whatever its radius, which keeps a radius that changes from row
  // to row as cheap as a fixed one.
  void filterColumns(Channels* image, int width, int height, const Box* boxes, int reach, std::vector<Sum>& prefix) {
    constexpr int strip = 16;
    prefix.resize(static_cast<size_t>(height + 2 * reach + 1) * strip);
    for (int left = 0; left < width; left += strip) {
      const auto lanes = std::min(strip, width - left);
      auto* sums = prefix.data();
      std::fill(sums, sums + strip, Sum(0));
      auto* next = sums + strip;
      const auto accumulate = [&](const Channels* row) {
        for (int lane = 0; lane < lanes; ++lane) next[lane] = next[lane - strip] + widen(row[lane]);
        next += strip;
      };
      const auto* firstRow = image + left;
      const auto* lastRow = image + static_cast<size_t>(height - 1) * width + left;
      for (int step = 0; step < reach; ++step) accumulate(firstRow);
      for (int y = 0; y < height; ++y) accumulate(image + static_cast<size_t>(y) * width + left);
      for (int step = 0; step < reach; ++step) accumulate(lastRow);
      for (int y = 0; y < height; ++y) {
        const auto& box = boxes[y];
        // Prefix row i holds the sum of the extended column above index i.
        const auto* before = sums + static_cast<size_t>(y + reach - box.radius) * strip;
        const auto* after = sums + static_cast<size_t>(y + reach + box.radius + 1) * strip;
        auto* row = image + static_cast<size_t>(y) * width + left;
        for (int lane = 0; lane < lanes; ++lane) {
          const auto edges = (before[lane] - before[lane - strip]) + (after[lane + strip] - after[lane]);
          row[lane] = weigh(after[lane] - before[lane], edges, box);
        }
      }
    }
  }

  // Swaps rows and columns in blocks that stay in cache.
  void transpose(const Channels* source, Channels* target, int width, int height) {
    constexpr int block = 16;
    for (int top = 0; top < height; top += block) {
      for (int left = 0; left < width; left += block) {
        const auto bottom = std::min(height, top + block);
        const auto right = std::min(width, left + block);
        for (int y = top; y < bottom; ++y) {
          for (int x = left; x < right; ++x) target[static_cast<size_t>(x) * height + y] = source[static_cast<size_t>(y) * width + x];
        }
      }
    }
  }

  // Repeats the border of the covered area outward on the sides in `sides` (left 1, top 2, right 4, bottom 8).
  void extendEdges(Channels* image, int width, int height, int left, int top, int right, int bottom, int sides) {
    left = std::clamp(left, 0, width);
    right = std::clamp(right, 0, width);
    top = std::clamp(top, 0, height);
    bottom = std::clamp(bottom, 0, height);
    if (left >= right || top >= bottom) return;
    const bool extendLeft = sides & 1;
    const bool extendTop = sides & 2;
    const bool extendRight = sides & 4;
    const bool extendBottom = sides & 8;
    for (int y = top; y < bottom; ++y) {
      auto* row = image + static_cast<size_t>(y) * width;
      if (extendLeft) std::fill(row, row + left, row[left]);
      if (extendRight) std::fill(row + right, row + width, row[right - 1]);
    }
    const auto first = extendLeft ? 0 : left;
    const auto last = extendRight ? width : right;
    if (extendTop) {
      const auto* source = image + static_cast<size_t>(top) * width;
      for (int y = 0; y < top; ++y) std::copy(source + first, source + last, image + static_cast<size_t>(y) * width + first);
    }
    if (extendBottom) {
      const auto* source = image + static_cast<size_t>(bottom - 1) * width;
      for (int y = bottom; y < height; ++y) std::copy(source + first, source + last, image + static_cast<size_t>(y) * width + first);
    }
  }
} // namespace

void BackdropBoxBlur::filter(alias_ref<jclass>, alias_ref<JBitmap> input, alias_ref<JBitmap> output, alias_ref<JArrayFloat> sigmas,
                             jboolean vertical, jint inputX, jint inputY, jint width, jint height, jint left, jint top, jint right,
                             jint bottom, jint sides) {
  auto env = Environment::current();
  BitmapPixels source(env, input.get());
  BitmapPixels target(env, output.get());
  // The blur covers width x height pixels, read from the input at (inputX, inputY) and written to the output's top left.
  const auto gradient = vertical ? height : width;
  if (width <= 0 || height <= 0 || width > static_cast<int>(target.info.width) || height > static_cast<int>(target.info.height) ||
      inputX < 0 || inputY < 0 || inputX + width > static_cast<int>(source.info.width) ||
      inputY + height > static_cast<int>(source.info.height) || sigmas->size() < static_cast<size_t>(gradient)) {
    throw std::invalid_argument("Invalid backdrop blur dimensions.");
  }
  // Reuse scratch space across blur views on the UI thread.
  thread_local std::vector<Channels> image;
  thread_local std::vector<Channels> turned;
  thread_local std::vector<Channels> line;
  thread_local std::vector<Sum> prefix;
  thread_local std::vector<float> spread;
  thread_local std::vector<Box> boxes;
  const auto size = static_cast<size_t>(width) * height;
  image.resize(size);
  spread.resize(gradient);
  boxes.resize(gradient);
  sigmas->getRegion(0, gradient, spread.data());
  std::transform(spread.begin(), spread.end(), boxes.begin(), makeBox);
  int reach = 1;
  for (const auto& box : boxes) reach = std::max(reach, box.radius + 1);

  // The bitmaps hold premultiplied RGBA, so no conversion is needed beyond the extra fractional bits.
  for (int y = 0; y < height; ++y) {
    const auto* row = reinterpret_cast<const Bytes*>(static_cast<const uint8_t*>(source.data) + static_cast<size_t>(y + inputY) * source.info.stride) + inputX;
    auto* pixels = image.data() + static_cast<size_t>(y) * width;
    for (int x = 0; x < width; ++x) pixels[x] = __builtin_convertvector(row[x], Channels) << 8;
  }
  extendEdges(image.data(), width, height, left, top, right, bottom, sides);
  // The radius varies along the gradient. Turn a horizontal gradient into a vertical one, so that each pass
  // keeps one box across the lanes it computes together.
  auto* work = image.data();
  auto columns = width;
  auto rows = height;
  if (!vertical) {
    turned.resize(size);
    transpose(image.data(), turned.data(), width, height);
    work = turned.data();
    std::swap(columns, rows);
  }
  // Three fractional box passes per axis approximate a Gaussian in linear time.
  for (int iteration = 0; iteration < 3; ++iteration) {
    filterColumns(work, columns, rows, boxes.data(), reach, prefix);
    filterRows(work, columns, rows, boxes.data(), line);
  }
  if (!vertical) transpose(turned.data(), image.data(), columns, rows);
  for (int y = 0; y < height; ++y) {
    auto* row = reinterpret_cast<Bytes*>(static_cast<uint8_t*>(target.data) + static_cast<size_t>(y) * target.info.stride);
    const auto* pixels = image.data() + static_cast<size_t>(y) * width;
    for (int x = 0; x < width; ++x) row[x] = __builtin_convertvector((pixels[x] + 128) >> 8, Bytes);
  }
}

void BackdropBoxBlur::registerNatives() {
  javaClassStatic()->registerNatives({makeNativeMethod("filter", BackdropBoxBlur::filter)});
}
} // namespace margelo::nitro::renderer
