# tgfx and the libraries it vendors, prebuilt per ABI. The package's `build` script downloads them.
option(TGFX_RN_VULKAN "Use the Vulkan backend instead of OpenGL ES" ON)
if(TGFX_RN_VULKAN)
  set(TGFX_LIB "${CMAKE_CURRENT_LIST_DIR}/libs-vulkan/${ANDROID_ABI}/libtgfx.a")
else()
  set(TGFX_LIB "${CMAKE_CURRENT_LIST_DIR}/libs/${ANDROID_ABI}/libtgfx.a")
endif()
if(NOT EXISTS "${TGFX_LIB}")
  message(FATAL_ERROR "${TGFX_LIB} is missing. Run `bun install` at the repository root, or `bun run build` in react-nitro-tgfx.")
endif()
add_library(tgfx STATIC IMPORTED)
set_target_properties(tgfx PROPERTIES IMPORTED_LOCATION "${TGFX_LIB}")

if(TGFX_RN_VULKAN)
  target_compile_definitions(NitroTgfx PRIVATE TGFX_RN_VULKAN)
  # AImage/AImageReader plane access for the video path lives in libmediandk.
  target_link_libraries(NitroTgfx mediandk)
endif()

target_include_directories(NitroTgfx PRIVATE
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/Buffers"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/Core"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/Export"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/Image"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/Offscreen"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/Path"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/Render"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/Scene"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/TextLayout"
  # HarfBuzz's public headers only. It is already compiled into the tgfx
  # archive this links against, so these declare what is there rather than
  # adding a dependency. See cpp/third_party/harfbuzz/README.md.
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/third_party/harfbuzz"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/third_party/tgfx/include"
  "${CMAKE_CURRENT_LIST_DIR}/../nitrogen/generated/shared/c++/include/NitroTgfx"
)

# tgfx's in-tree build linked GLESv3 (ES3 entry points like
# glVertexAttribDivisor) and jnigraphics (AndroidBitmap_*) itself; the prebuilt
# archive needs them supplied here.
target_link_libraries(NitroTgfx log android EGL GLESv2 GLESv3 jnigraphics tgfx)

# TgfxNative's JNI functions are only called from Kotlin, so keep them when linking the static library.
target_link_options(NitroTgfx INTERFACE
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_bindValues"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_clearScene"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_create"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_destroy"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_draw"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_hardwareBufferPointer"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_hasPendingSnapshot"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_hitTest"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_prewarm"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_pushValues"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_releaseDetached"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_setColorSpace"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_setOpaque"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_setPixelRatio"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_setScene"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_setStringValues"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_setValues"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_setViewport"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_setWakeTarget"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_snapshot"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_surfaceChanged"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_surfaceCreated"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_surfaceDestroyed"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_surfaceDetach"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_videoStreamCreate"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_videoStreamDestroy"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_videoStreamNotify"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_videoStreamRebuild"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_videoStreamRelease"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_videoStreamSurface"
  "LINKER:-u,Java_com_margelo_nitro_tgfx_TgfxNative_videoStreamUpdate"
)
