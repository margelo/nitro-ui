#include <NitroLayout/NaturalSize.h>
#include <cmath>
#include <cstdio>

static void* gContext = nullptr;
static NLMeasureCallback gCallback = nullptr;
static int gDirty = 0;
static int gFailures = 0;

extern "C" void NLSetMeasureCallback(NLNodeRef, void* context, NLMeasureCallback callback) {
  gContext = context;
  gCallback = callback;
}
extern "C" void NLMarkDirty(NLNodeRef) { gDirty++; }

static bool near(float a, float b) { return std::fabs(a - b) < 0.01f; }

static void expectSize(const char* name, float w, NLConstraintMode wm, float h, NLConstraintMode hm, float ew, float eh) {
  NLSize s = gCallback(gContext, w, wm, h, hm);
  if (near(s.width, ew) && near(s.height, eh)) std::printf("PASS %s -> %g x %g\n", name, s.width, s.height);
  else { gFailures++; std::printf("FAIL %s -> %g x %g, expected %g x %g\n", name, s.width, s.height, ew, eh); }
}
static void expectDirty(const char* name, int expected) {
  if (gDirty == expected) std::printf("PASS %s dirty=%d\n", name, gDirty);
  else { gFailures++; std::printf("FAIL %s dirty=%d, expected %d\n", name, gDirty, expected); }
}

int main() {
  const float nan = NAN;
  NLNodeRef node = reinterpret_cast<NLNodeRef>(0x1000);
  NLNaturalSize size{};
  NLBindNaturalSize(node, &size);
  if (gContext != &size || gCallback == nullptr) { std::printf("FAIL bind did not install callback\n"); return 1; }

  // Initial update before any measure must not dirty.
  NLUpdateNaturalSize(node, &size, 160, 100);
  expectDirty("update before first measure", 0);

  expectSize("fixed width 200", 200, NLMeasureExactly, nan, NLMeasureUndefined, 200, 125);
  expectSize("fixed width 200, height at most 50", 200, NLMeasureExactly, 50, NLMeasureAtMost, 200, 50);
  expectSize("fixed height 120", nan, NLMeasureUndefined, 120, NLMeasureExactly, 192, 120);
  expectSize("fixed height 120, width at most 100", 100, NLMeasureAtMost, 120, NLMeasureExactly, 100, 120);
  expectSize("both open, ample space", 300, NLMeasureAtMost, 400, NLMeasureAtMost, 160, 100);
  expectSize("both undefined", nan, NLMeasureUndefined, nan, NLMeasureUndefined, 160, 100);
  expectSize("width at most 80", 80, NLMeasureAtMost, nan, NLMeasureUndefined, 80, 50);
  expectSize("height at most 50", 300, NLMeasureAtMost, 50, NLMeasureAtMost, 80, 50);
  expectSize("both fixed", 40, NLMeasureExactly, 160, NLMeasureExactly, 40, 160);

  // Measured now, so a change dirties once; same size does not.
  NLUpdateNaturalSize(node, &size, 160, 100);
  expectDirty("same size after measure", 0);
  NLUpdateNaturalSize(node, &size, 100, 300);
  expectDirty("new size after measure", 1);
  NLUpdateNaturalSize(node, &size, 1, 1);
  expectDirty("second change before relayout", 1);

  expectSize("portrait fixed width 50", 50, NLMeasureExactly, nan, NLMeasureUndefined, 50, 50);
  NLUpdateNaturalSize(node, &size, 100, 300);
  expectSize("portrait 100x300 fixed width 50", 50, NLMeasureExactly, nan, NLMeasureUndefined, 50, 150);
  expectDirty("change after re-measure", 2);

  // Unknown size.
  NLUpdateNaturalSize(node, &size, 0, 0);
  expectDirty("to unknown after measure", 3);
  expectSize("unknown, fixed width 120", 120, NLMeasureExactly, nan, NLMeasureUndefined, 120, 0);
  expectSize("unknown, both open", 300, NLMeasureAtMost, 400, NLMeasureAtMost, 0, 0);
  expectSize("unknown, fixed height", nan, NLMeasureUndefined, 40, NLMeasureExactly, 0, 40);

  // A fresh node with a fixed frame that is never measured keeps its layout.
  NLNaturalSize fixed{};
  int before = gDirty;
  NLBindNaturalSize(node, &fixed);
  NLUpdateNaturalSize(node, &fixed, 160, 100);
  NLUpdateNaturalSize(node, &fixed, 10, 90);
  expectDirty("unmeasured node never dirties", before);

  std::printf("failures=%d\n", gFailures);
  return gFailures == 0 ? 0 : 1;
}
