target_link_libraries(NitroVisionCamera android)

# NativeBufferHelper's JNI functions are only called from Kotlin, so keep them when linking the static library.
target_link_options(NitroVisionCamera INTERFACE
  "LINKER:-u,Java_com_margelo_nitro_camera_utils_NativeBufferHelper_getHardwareBufferPointer"
  "LINKER:-u,Java_com_margelo_nitro_camera_utils_NativeBufferHelper_releaseHardwareBufferPointer"
)
