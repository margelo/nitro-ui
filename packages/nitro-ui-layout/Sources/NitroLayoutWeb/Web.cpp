#include <NitroLayout/Layout.h>

#include <cstdint>

#define NL_WEB_IMPORT(name) __attribute__((import_module("nitroLayout"), import_name(#name)))
#define NL_WEB_EXPORT(name) __attribute__((export_name(#name)))

extern "C" {

// The browser host identifies views by numeric IDs instead of native pointers.
NL_WEB_IMPORT(measure)
void NLWebMeasure(uint32_t view, float width, int32_t widthMode, float height, int32_t heightMode);
NL_WEB_IMPORT(applyFrame)
void NLWebApplyFrame(uint32_t view, float x, float y, float width, float height);

}

namespace {

// Measurement and frame callbacks run synchronously on the single browser thread.
NLSize measuredSize{0.f, 0.f};
float results[4]{0.f, 0.f, 0.f, 0.f};

uint32_t viewID(void* context) {
  return static_cast<uint32_t>(reinterpret_cast<uintptr_t>(context));
}

void* viewContext(uint32_t view) {
  return reinterpret_cast<void*>(static_cast<uintptr_t>(view));
}

NLSize measure(void* context, float width, NLConstraintMode widthMode, float height, NLConstraintMode heightMode) {
  measuredSize = {0.f, 0.f};
  NLWebMeasure(viewID(context), width, widthMode, height, heightMode);
  return measuredSize;
}

void applyFrame(void* context, float x, float y, float width, float height) {
  NLWebApplyFrame(viewID(context), x, y, width, height);
}

} // namespace

extern "C" {

// Single-threaded WASI builds of libc++abi omit this. The page's only thread never exits,
// so destructors registered for thread-local objects would never run anyway.
// TODO: Remove once the LLVM release with https://github.com/llvm/llvm-project/pull/186054 ships in
// Homebrew's wasi-runtimes. wasi-sdk 32 and newer already carry the fix:
// https://github.com/WebAssembly/wasi-sdk/issues/610
int __cxa_thread_atexit(void (*)(void*), void*, void*) {
  return 0;
}

NL_WEB_EXPORT(NLWebCreate)
NLNodeRef NLWebCreate(float pixelsPerPoint, uint32_t view) {
  NLNodeRef node = NLCreate(pixelsPerPoint);
  NLSetFrameCallback(node, viewContext(view), applyFrame);
  return node;
}

NL_WEB_EXPORT(NLWebSetMeasured)
void NLWebSetMeasured(NLNodeRef node, uint32_t view, bool measured) {
  if (measured) {
    NLSetMeasureCallback(node, viewContext(view), measure);
  } else {
    NLSetMeasureCallback(node, nullptr, nullptr);
  }
}

NL_WEB_EXPORT(NLWebSetMeasuredSize)
void NLWebSetMeasuredSize(float width, float height) {
  measuredSize = {width, height};
}

NL_WEB_EXPORT(NLWebResults)
float* NLWebResults() {
  return results;
}

NL_WEB_EXPORT(NLWebLoadFrame)
void NLWebLoadFrame(NLNodeRef node) {
  const NLFrame frame = NLGetFrame(node);
  results[0] = frame.x;
  results[1] = frame.y;
  results[2] = frame.width;
  results[3] = frame.height;
}

NL_WEB_EXPORT(NLWebLoadInsets)
void NLWebLoadInsets(NLNodeRef node) {
  const NLInsets insets = NLGetInsets(node);
  results[0] = insets.top;
  results[1] = insets.right;
  results[2] = insets.bottom;
  results[3] = insets.left;
}

}
