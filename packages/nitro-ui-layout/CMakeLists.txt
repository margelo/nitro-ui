cmake_minimum_required(VERSION 3.22.1)
project(NitroUILayout LANGUAGES C CXX)

add_library(NitroLayout STATIC Sources/NitroLayout/Handle.cpp Sources/NitroLayout/NaturalSize.cpp)
target_compile_features(NitroLayout PRIVATE cxx_std_20)
target_include_directories(NitroLayout PUBLIC include)

if(TARGET hermesvm)
  add_library(NitroUILayout STATIC
    Generated/nitroLayout.c
    Sources/NitroUILayout/InstallHermesBindings.cpp
  )
  target_include_directories(NitroUILayout PUBLIC Sources/NitroUILayout/include
    PRIVATE Generated "${NITRO_HERMES}/hermes/include" "${CMAKE_BINARY_DIR}/hermes/lib/config")
  target_compile_definitions(NitroUILayout PRIVATE STATIC_HERMES)
  target_compile_options(NitroUILayout PRIVATE -fno-strict-aliasing -fno-strict-overflow)
  target_link_libraries(NitroUILayout PUBLIC NitroLayout hermesvm)
endif()
