cmake_minimum_required(VERSION 3.22.1)
project(ReactNitroLayout LANGUAGES C CXX)

add_library(NitroLayout STATIC Sources/NitroLayout/Handle.cpp)
target_compile_features(NitroLayout PRIVATE cxx_std_20)
target_include_directories(NitroLayout PUBLIC include)

if(TARGET hermesvm)
  add_library(ReactNitroLayout STATIC
    Generated/nitroLayout.c
    Sources/ReactNitroLayout/InstallHermesBindings.cpp
  )
  target_include_directories(ReactNitroLayout PUBLIC Sources/ReactNitroLayout/include
    PRIVATE Generated "${REACT_NITRO_HERMES}/hermes/include" "${CMAKE_BINARY_DIR}/hermes/lib/config")
  target_compile_definitions(ReactNitroLayout PRIVATE STATIC_HERMES)
  target_compile_options(ReactNitroLayout PRIVATE -fno-strict-aliasing -fno-strict-overflow)
  target_link_libraries(ReactNitroLayout PUBLIC NitroLayout hermesvm)
endif()
