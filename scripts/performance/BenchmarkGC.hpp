#pragma once

#include <hermes/Public/GCConfig.h>
#include <jni.h>
#include <chrono>
#include <cstring>

namespace {
// Android runs the renderer and the JS runtime on the main looper. Reading this
// thread's counter excludes concurrent Hades work on the collector thread.
struct YoungPauses {
  using Clock = std::chrono::steady_clock;
  Clock::time_point start;
  Clock::duration total{};
  int count = 0;
  bool active = false;
};
thread_local YoungPauses youngPauses;

void measureYoungPause(::hermes::vm::GCEventKind event, const char* label) {
  if (!youngPauses.active || std::strcmp(label, "GC Young Gen") != 0) return;
  const auto now = YoungPauses::Clock::now();
  if (event == ::hermes::vm::GCEventKind::CollectionStart) {
    youngPauses.start = now;
  } else {
    youngPauses.total += now - youngPauses.start;
    ++youngPauses.count;
  }
}
} // namespace

extern "C" JNIEXPORT void JNICALL
Java_com_margelo_nitroui_example_BenchmarkGC_begin(JNIEnv*, jobject) {
  youngPauses = {};
  youngPauses.active = true;
}

extern "C" JNIEXPORT jdouble JNICALL
Java_com_margelo_nitroui_example_BenchmarkGC_end(JNIEnv*, jobject) {
  youngPauses.active = false;
  return std::chrono::duration<double, std::milli>(youngPauses.total).count();
}

extern "C" JNIEXPORT jint JNICALL
Java_com_margelo_nitroui_example_BenchmarkGC_count(JNIEnv*, jobject) {
  return youngPauses.count;
}
