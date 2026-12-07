# Adds the `hermesvm` and `jsi` targets to an Android app's build and sets NITRO_HERMES_CONFIG to the folder with
# the generated `libhermesvm-config.h`. `nitro-ui prepare` sets NITRO_HERMES_PREBUILT when nitro-hermes-android is
# installed at the version nitro-hermes pins. An ABI without prebuilt libraries compiles Hermes from source.
set(NITRO_HERMES_SOURCE "${CMAKE_CURRENT_LIST_DIR}/../hermes")
set(NITRO_HERMES_ABI "${NITRO_HERMES_PREBUILT}/${ANDROID_ABI}")
if(NITRO_HERMES_PREBUILT AND EXISTS "${NITRO_HERMES_ABI}/lib/libhermesvm.so")
  # The same interface the source targets export, with the generated headers from the package.
  add_library(jsi SHARED IMPORTED)
  set_target_properties(jsi PROPERTIES
    IMPORTED_LOCATION "${NITRO_HERMES_ABI}/lib/libjsi.so"
    INTERFACE_INCLUDE_DIRECTORIES "${NITRO_HERMES_SOURCE}/API/jsi"
  )
  add_library(hermesvm SHARED IMPORTED)
  set_target_properties(hermesvm PROPERTIES
    IMPORTED_LOCATION "${NITRO_HERMES_ABI}/lib/libhermesvm.so"
    INTERFACE_INCLUDE_DIRECTORIES "${NITRO_HERMES_SOURCE}/public;${NITRO_HERMES_SOURCE}/API;${NITRO_HERMES_SOURCE}/include;${NITRO_HERMES_ABI}/include/lib/config;${NITRO_HERMES_SOURCE}/external;${NITRO_HERMES_SOURCE}/external/llvh/include;${NITRO_HERMES_SOURCE}/external/llvh/gen/include;${NITRO_HERMES_ABI}/include/external/llvh/include;${NITRO_HERMES_SOURCE}/API/jsi"
    INTERFACE_LINK_LIBRARIES jsi
  )
  set(NITRO_HERMES_CONFIG "${NITRO_HERMES_ABI}/include/lib/config")
else()
  include("${CMAKE_CURRENT_LIST_DIR}/options.cmake")
  # Static Hermes uses NDEBUG to select the VM object layout, so Debug builds optimize the engine as well.
  set(NITRO_HERMES_C_FLAGS_DEBUG "${CMAKE_C_FLAGS_DEBUG}")
  set(NITRO_HERMES_CXX_FLAGS_DEBUG "${CMAKE_CXX_FLAGS_DEBUG}")
  string(APPEND CMAKE_C_FLAGS_DEBUG " -O3 -DNDEBUG")
  string(APPEND CMAKE_CXX_FLAGS_DEBUG " -O3 -DNDEBUG")
  add_subdirectory("${NITRO_HERMES_SOURCE}" hermes EXCLUDE_FROM_ALL)
  set(CMAKE_C_FLAGS_DEBUG "${NITRO_HERMES_C_FLAGS_DEBUG}")
  set(CMAKE_CXX_FLAGS_DEBUG "${NITRO_HERMES_CXX_FLAGS_DEBUG}")
  set(NITRO_HERMES_CONFIG "${CMAKE_CURRENT_BINARY_DIR}/hermes/lib/config")
endif()
