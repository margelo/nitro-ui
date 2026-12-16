#include <NitroLayout/NaturalSize.h>

#include <algorithm>
#include <limits>

namespace {

float limit(float value, NLConstraintMode mode) {
  return mode == NLMeasureUndefined ? std::numeric_limits<float>::infinity() : value;
}

NLSize measure(void* context, float width, NLConstraintMode widthMode, float height, NLConstraintMode heightMode) {
  auto& natural = *static_cast<NLNaturalSize*>(context);
  natural.sizesLayout = true;
  const bool hasWidth = widthMode == NLMeasureExactly;
  const bool hasHeight = heightMode == NLMeasureExactly;
  const bool isKnown = natural.width > 0 && natural.height > 0;
  if (!isKnown || (hasWidth && hasHeight)) {
    return {hasWidth ? width : 0, hasHeight ? height : 0};
  }
  if (hasWidth) {
    return {width, std::min(width * natural.height / natural.width, limit(height, heightMode))};
  }
  if (hasHeight) {
    return {std::min(height * natural.width / natural.height, limit(width, widthMode)), height};
  }
  const float scale =
      std::min({1.f, limit(width, widthMode) / natural.width, limit(height, heightMode) / natural.height});
  return {natural.width * scale, natural.height * scale};
}

} // namespace

void NLBindNaturalSize(NLNodeRef node, NLNaturalSize* size) {
  NLSetMeasureCallback(node, size, measure);
}

void NLUpdateNaturalSize(NLNodeRef node, NLNaturalSize* size, float width, float height) {
  if (size->width == width && size->height == height) return;
  size->width = width;
  size->height = height;
  // A view with a fixed frame was never measured, so a new picture leaves its layout as it is.
  if (!size->sizesLayout) return;
  size->sizesLayout = false;
  NLMarkDirty(node);
}
