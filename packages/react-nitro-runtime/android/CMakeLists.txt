cmake_minimum_required(VERSION 3.22.1)
project(ReactNitroAndroid LANGUAGES C CXX ASM)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
get_filename_component(REPOSITORY "${CMAKE_CURRENT_SOURCE_DIR}/../../.." ABSOLUTE)
set(PACKAGES "${REPOSITORY}/packages")
set(NITRO "${REPOSITORY}/node_modules/nitro-core/native")
find_package(fbjni REQUIRED CONFIG)

set(HERMES_ENABLE_TEST_SUITE OFF CACHE BOOL "" FORCE)
set(HERMES_ENABLE_INTL ON CACHE BOOL "" FORCE)
set(HERMES_ENABLE_DEBUGGER OFF CACHE BOOL "" FORCE)
set(HERMES_ALLOW_BOOST_CONTEXT 0 CACHE STRING "" FORCE)
set(HERMESVM_ALLOW_JIT 0 CACHE STRING "" FORCE)
set(HERMES_BUILD_SHARED_JSI ON CACHE BOOL "" FORCE)
set(HERMES_IS_ANDROID ON CACHE BOOL "" FORCE)
set(HERMES_SLOW_DEBUG OFF CACHE BOOL "" FORCE)
set(IMPORT_HOST_COMPILERS "${PACKAGES}/react-nitro-hermes/.build/hermes-cmake/ImportHostCompilers.cmake" CACHE FILEPATH "" FORCE)
add_subdirectory("${PACKAGES}/react-nitro-hermes/hermes" hermes EXCLUDE_FROM_ALL)
add_subdirectory("${PACKAGES}/react-nitro-yoga/yoga/yoga" yoga EXCLUDE_FROM_ALL)

file(GLOB NITRO_SHARED CONFIGURE_DEPENDS "${NITRO}/cpp/src/*.cpp")
file(GLOB NITRO_ANDROID CONFIGURE_DEPENDS "${NITRO}/android/src/main/cpp/src/*.cpp")
# Bare Nitro ships flat Android headers; generated bindings use module-qualified includes.
file(GLOB_RECURSE NITRO_ANDROID_HEADERS CONFIGURE_DEPENDS "${NITRO}/android/src/main/cpp/*.hpp")
foreach(HEADER IN LISTS NITRO_ANDROID_HEADERS)
  get_filename_component(NAME "${HEADER}" NAME)
  configure_file("${HEADER}" "${CMAKE_CURRENT_BINARY_DIR}/include/NitroModules/${NAME}" COPYONLY)
endforeach()
add_library(NitroModules STATIC ${NITRO_SHARED} ${NITRO_ANDROID})
add_library(nitro-core::NitroModules ALIAS NitroModules)
target_compile_definitions(NitroModules PUBLIC NITRO_JSI_HAS_FAST_UTF16=true)
target_compile_definitions(NitroModules PUBLIC REACT_NITRO_CORE_VERSION="${REACT_NITRO_CORE_VERSION}")
target_include_directories(NitroModules PUBLIC "${CMAKE_CURRENT_BINARY_DIR}/include" "${NITRO}/cpp/include" "${NITRO}/android/src/main/cpp" "${NITRO}/android/src/main/cpp/core" "${NITRO}/android/src/main/cpp/utils" "${NITRO}/android/src/main/cpp/threading")
target_link_libraries(NitroModules PUBLIC jsi fbjni::fbjni android log)
set(nitro-core_DIR "${PACKAGES}/nitro-core/android")

foreach(MODULE IN ITEMS Core Networking Renderer Navigation)
  string(TOLOWER "${MODULE}" PACKAGE_SUFFIX)
  set(GENERATED "${PACKAGES}/react-nitro-${PACKAGE_SUFFIX}/nitrogen/generated")
  add_library(ReactNitro${MODULE} STATIC)
  include("${GENERATED}/android/ReactNitro${MODULE}+autolinking.cmake")
  target_include_directories(ReactNitro${MODULE} PUBLIC "${GENERATED}/shared/c++/include" "${GENERATED}/android/c++/include" "${GENERATED}/android/include")
endforeach()
include("${PACKAGES}/react-nitro-networking/android/CMakeLists.txt")
target_link_libraries(ReactNitroNavigation ReactNitroRenderer)

target_sources(ReactNitroCore PRIVATE
  "${PACKAGES}/react-nitro-core/android/src/main/cpp/HybridPerformance.cpp"
  "${PACKAGES}/react-nitro-core/android/src/main/cpp/HybridLogger.cpp"
)
target_include_directories(ReactNitroCore PUBLIC "${PACKAGES}/react-nitro-core/android/src/main/cpp/include")

add_library(ReactNitroYoga STATIC "${PACKAGES}/react-nitro-yoga/Generated/yoga.c" "${PACKAGES}/react-nitro-yoga/Sources/ReactNitroYoga/InstallHermesBindings.cpp")
target_include_directories(ReactNitroYoga PUBLIC "${PACKAGES}/react-nitro-yoga/include" PRIVATE "${PACKAGES}/react-nitro-yoga/Generated" "${PACKAGES}/react-nitro-hermes/hermes/include" "${CMAKE_CURRENT_BINARY_DIR}/hermes/lib/config")
target_compile_definitions(ReactNitroYoga PRIVATE STATIC_HERMES)
target_compile_options(ReactNitroYoga PRIVATE -fno-strict-aliasing -fno-strict-overflow)
target_link_libraries(ReactNitroYoga PUBLIC yogacore hermesvm)

add_library(ReactNitroRuntime SHARED
  src/main/cpp/OnLoad.cpp
  src/main/cpp/AndroidRuntime.cpp
  src/main/cpp/AndroidDispatcher.cpp
  src/main/cpp/YogaNode.cpp
  "${PACKAGES}/react-nitro-runtime/Sources/ReactNitroRuntimeCxx/MappedFileBuffer.cpp"
)
target_include_directories(ReactNitroRuntime PRIVATE "${PACKAGES}/react-nitro-runtime/Sources/ReactNitroRuntimeCxx" "${PACKAGES}/react-nitro-runtime/Sources/ReactNitroRuntimeCxx/include" "${PACKAGES}/react-nitro-yoga/yoga")
target_link_libraries(ReactNitroRuntime PRIVATE ReactNitroYoga ReactNitroCore ReactNitroNetworking ReactNitroRenderer ReactNitroNavigation NitroModules)

target_sources(ReactNitroRuntime PRIVATE "${PACKAGES}/react-nitro-renderer/android/src/main/cpp/ImagePixels.cpp")
target_include_directories(ReactNitroRuntime PRIVATE "${PACKAGES}/react-nitro-renderer/android/src/main/cpp")
target_link_libraries(ReactNitroRuntime PRIVATE jnigraphics)
