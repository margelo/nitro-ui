cmake_minimum_required(VERSION 3.22.1)
project(ReactNitroStarlight LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 20)

set(STARLIGHT_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/Starlight")
file(GLOB_RECURSE STARLIGHT_SOURCES CONFIGURE_DEPENDS
  "${STARLIGHT_ROOT}/*.c" "${STARLIGHT_ROOT}/*.cc" "${STARLIGHT_ROOT}/*.cpp"
)
add_library(Starlight STATIC ${STARLIGHT_SOURCES})
target_include_directories(Starlight PUBLIC "${CMAKE_CURRENT_SOURCE_DIR}/yoga" PRIVATE "${STARLIGHT_ROOT}")
target_compile_options(Starlight PRIVATE -fno-omit-frame-pointer)
set_target_properties(Starlight PROPERTIES CXX_VISIBILITY_PRESET hidden)
