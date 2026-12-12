#include <NitroLayout/Layout.h>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>

struct Rec { float x = 0, y = 0, w = 0, h = 0; int n = 0; };
static void onFrame(void* c, float x, float y, float w, float h) {
  auto* r = static_cast<Rec*>(c);
  r->x = x; r->y = y; r->w = w; r->h = h; r->n++;
}
struct M { float w, h; };
static NLSize measure(void* c, float w, NLConstraintMode wm, float h, NLConstraintMode hm) {
  auto* m = static_cast<M*>(c);
  float rw = m->w, rh = m->h;
  if (wm == NLMeasureExactly) rw = w; else if (wm == NLMeasureAtMost && rw > w) rw = w;
  if (hm == NLMeasureExactly) rh = h; else if (hm == NLMeasureAtMost && rh > h) rh = h;
  return {rw, rh};
}

int main() {
  const char* ev = std::getenv("EVIDENCE_DIR");
  std::string path = std::string(ev ? ev : ".") + "/sr_cases.txt";
  FILE* log = std::fopen(path.c_str(), "w");
  const float scales[] = {2.75f, 2.625f, 3.0f, 2.0f};
  long totalClipW = 0, totalClipH = 0, totalMissing = 0, totalPastPadding = 0, totalPastBubble = 0, totalCases = 0;
  for (float s : scales) {
    const float widths[] = {1080.f / s, 1080.f / s + 0.5f, 1179.f / s};
    long clipW = 0, clipH = 0, missing = 0, pastPadding = 0, pastBubble = 0, cases = 0, logged = 0;
    for (float W : widths) {
      for (int i = 0; i < 14000; ++i) {
        M m{100.f + i * 0.0137f, 17.0f + std::fmod(i * 0.173f, 2.0f)};
        Rec textRec, bubbleRec;
        NLNodeRef root = NLCreate(s);
        NLNodeRef toast = NLCreate(s);
        NLSetPositionType(toast, NLAbsolute);
        NLSetInset(toast, NLBottom, 44, NLPoint);
        NLSetInset(toast, NLLeft, 16, NLPoint);
        NLSetInset(toast, NLRight, 16, NLPoint);
        NLSetAlignItems(toast, NLAlignCenter);
        NLNodeRef bubble = NLCreate(s);
        NLSetPadding(bubble, NLTop, 10, NLPoint);
        NLSetPadding(bubble, NLBottom, 10, NLPoint);
        NLSetPadding(bubble, NLLeft, 16, NLPoint);
        NLSetPadding(bubble, NLRight, 16, NLPoint);
        NLNodeRef text = NLCreate(s);
        NLSetMeasureCallback(text, &m, measure);
        NLSetFrameCallback(text, &textRec, onFrame);
        NLSetFrameCallback(bubble, &bubbleRec, onFrame);
        NLAppendChild(root, toast);
        NLAppendChild(toast, bubble);
        NLAppendChild(bubble, text);
        NLSolve(root, W, 852.f);
        NLApplyLayout(root);
        cases++;
        if (textRec.n == 0 || bubbleRec.n == 0) { missing++; }
        else {
          bool cw = textRec.w * s < m.w * s - 0.01f;
          bool ch = textRec.h * s < m.h * s - 0.01f;
          bool pp = textRec.x + textRec.w > bubbleRec.w - 16.f + 0.5f / s;
          bool pb = textRec.x + textRec.w > bubbleRec.w + 0.5f / s;
          clipW += cw; clipH += ch; pastPadding += pp; pastBubble += pb;
          if ((cw || ch || pp) && logged < 40 && log) {
            logged++;
            std::fprintf(log, "s=%.3f W=%.4f measured=(%.4f,%.4f) text=(x %.4f w %.4f h %.4f) bubble w=%.4f px: text %.3f measured %.3f%s%s%s\n",
              s, W, m.w, m.h, textRec.x, textRec.w, textRec.h, bubbleRec.w, textRec.w * s, m.w * s,
              cw ? " CLIP_W" : "", ch ? " CLIP_H" : "", pp ? " PAST_PADDING" : "");
          }
        }
        NLRemoveChild(bubble, text);
        NLRemoveChild(toast, bubble);
        NLRemoveChild(root, toast);
        NLDestroy(text); NLDestroy(bubble); NLDestroy(toast); NLDestroy(root);
      }
    }
    std::printf("scale %.3f: cases=%ld clippedWidth=%ld clippedHeight=%ld missingFrames=%ld textPastBubblePadding=%ld textPastBubbleEdge=%ld\n",
      s, cases, clipW, clipH, missing, pastPadding, pastBubble);
    totalClipW += clipW; totalClipH += clipH; totalMissing += missing; totalPastPadding += pastPadding; totalPastBubble += pastBubble; totalCases += cases;
  }
  if (log) std::fclose(log);
  std::printf("TOTAL cases=%ld clippedWidth=%ld clippedHeight=%ld missingFrames=%ld textPastBubblePadding=%ld textPastBubbleEdge=%ld\n",
    totalCases, totalClipW, totalClipH, totalMissing, totalPastPadding, totalPastBubble);
  if (totalMissing > 0) { std::printf("HARNESS: frames not delivered\n"); return 2; }
  if (totalClipW > 0 || totalClipH > 0) { std::printf("FAIL: measured node received fewer pixels than measured\n"); return 1; }
  std::printf("PASS: no measured node lost pixels\n");
  return 0;
}
