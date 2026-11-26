///
/// NativeBufferHelper.cpp
/// Copyright © Marc Rousavy @ Margelo
///

#include <android/hardware_buffer.h>
#include <android/hardware_buffer_jni.h>
#include <jni.h>

extern "C" {

JNIEXPORT jlong JNICALL Java_com_margelo_nitro_camera_utils_NativeBufferHelper_getHardwareBufferPointer(JNIEnv* env, jclass,
                                                                                                        jobject hardwareBufferBoxed) {
  AHardwareBuffer* hardwareBuffer = AHardwareBuffer_fromHardwareBuffer(env, hardwareBufferBoxed);
  AHardwareBuffer_acquire(hardwareBuffer);
  uintptr_t memoryAddress = reinterpret_cast<uintptr_t>(hardwareBuffer);
  return static_cast<jlong>(memoryAddress);
}

JNIEXPORT void JNICALL Java_com_margelo_nitro_camera_utils_NativeBufferHelper_releaseHardwareBufferPointer(JNIEnv*, jclass,
                                                                                                           jlong hardwareBufferPointer) {
  AHardwareBuffer* hardwareBuffer = reinterpret_cast<AHardwareBuffer*>(hardwareBufferPointer);
  AHardwareBuffer_release(hardwareBuffer);
}

} // extern "C"
