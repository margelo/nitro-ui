cmake_minimum_required(VERSION 3.22.1)
project(ReactNitroAndroid LANGUAGES C CXX ASM)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
include("${REACT_NITRO_CONFIG_DIRECTORY}/config.cmake")
set(NITRO "${NITRO_CORE}/native")
find_package(fbjni REQUIRED CONFIG)

set(HERMES_ENABLE_NAPI OFF CACHE BOOL "" FORCE)
set(HERMES_ENABLE_TOOLS OFF CACHE BOOL "" FORCE)
set(HERMES_ENABLE_TEST_SUITE OFF CACHE BOOL "" FORCE)
set(HERMES_ENABLE_INTL ON CACHE BOOL "" FORCE)
set(HERMES_ENABLE_DEBUGGER OFF CACHE BOOL "" FORCE)
set(HERMES_ALLOW_BOOST_CONTEXT 0 CACHE STRING "" FORCE)
set(HERMESVM_ALLOW_JIT 0 CACHE STRING "" FORCE)
set(HERMESVM_INTERNAL_JAVASCRIPT_NATIVE ON CACHE BOOL "" FORCE)
set(HERMES_BUILD_SHARED_JSI ON CACHE BOOL "" FORCE)
set(HERMES_IS_ANDROID ON CACHE BOOL "" FORCE)
set(HERMES_SLOW_DEBUG OFF CACHE BOOL "" FORCE)
set(IMPORT_HOST_COMPILERS "${CMAKE_CURRENT_SOURCE_DIR}/cmake/ImportHostCompilers.cmake" CACHE FILEPATH "" FORCE)
# Debug apps still need a fast engine. Asserts stay on to catch JSI misuse.
# The flags only apply to Hermes, so they are restored after its directory.
set(REACT_NITRO_C_FLAGS_DEBUG "${CMAKE_C_FLAGS_DEBUG}")
set(REACT_NITRO_CXX_FLAGS_DEBUG "${CMAKE_CXX_FLAGS_DEBUG}")
string(APPEND CMAKE_C_FLAGS_DEBUG " -O2")
string(APPEND CMAKE_CXX_FLAGS_DEBUG " -O2")
add_subdirectory("${REACT_NITRO_HERMES}/hermes" hermes EXCLUDE_FROM_ALL)
set(CMAKE_C_FLAGS_DEBUG "${REACT_NITRO_C_FLAGS_DEBUG}")
set(CMAKE_CXX_FLAGS_DEBUG "${REACT_NITRO_CXX_FLAGS_DEBUG}")

add_subdirectory("${REACT_NITRO_LAYOUT}" layout EXCLUDE_FROM_ALL)
add_subdirectory("${REACT_NITRO_LAYOUT_PROVIDER}" layout-provider EXCLUDE_FROM_ALL)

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
set(nitro-core_DIR "${CMAKE_CURRENT_SOURCE_DIR}/cmake/nitro-core")

set(REACT_NITRO_MODULES Core Networking Renderer Navigation)
# Gradle sets this for Debug builds, the only ones with the dev tools.
if(REACT_NITRO_DEV_TOOLS)
  list(APPEND REACT_NITRO_MODULES Dev)
endif()
foreach(MODULE IN LISTS REACT_NITRO_MODULES)
  string(TOUPPER "${MODULE}" PACKAGE_NAME)
  set(GENERATED "${REACT_NITRO_${PACKAGE_NAME}}/nitrogen/generated")
  add_library(ReactNitro${MODULE} STATIC)
  include("${GENERATED}/android/ReactNitro${MODULE}+autolinking.cmake")
  target_include_directories(ReactNitro${MODULE} PUBLIC "${GENERATED}/shared/c++/include" "${GENERATED}/android/c++/include" "${GENERATED}/android/include")
endforeach()
include("${REACT_NITRO_NETWORKING}/android/CMakeLists.txt")
target_link_libraries(ReactNitroNavigation ReactNitroRenderer)

set(SIMDUTF_SWIFT "${REACT_NITRO_CORE}/third-party/simdutf-swift")
set(CSIMDUTF "${SIMDUTF_SWIFT}/Sources/CSimdUTF")
add_library(ReactNitroSimdUTF STATIC "${CSIMDUTF}/SimdUTFCAPI.cpp" "${CSIMDUTF}/SimdUTFImplementation.cpp")
target_compile_definitions(ReactNitroSimdUTF PRIVATE SIMDUTF_SWIFT_ENABLE_UTF8=1 SIMDUTF_SWIFT_ENABLE_UTF16=1)
target_include_directories(ReactNitroSimdUTF PUBLIC "${CSIMDUTF}/include" PRIVATE "${SIMDUTF_SWIFT}/simdutf/include" "${SIMDUTF_SWIFT}/simdutf/src")
target_link_libraries(ReactNitroCore ReactNitroSimdUTF)

set(ADA_URL "${REACT_NITRO_CORE}/third-party/ada")
target_compile_definitions(ReactNitroCore PRIVATE ADA_INCLUDE_URL_PATTERN=0)
target_include_directories(ReactNitroCore PRIVATE "${ADA_URL}/include" "${REACT_NITRO_CORE}/Sources/ReactNitroURL/include")
target_sources(ReactNitroCore PRIVATE
  "${ADA_URL}/src/ada.cpp"
  "${REACT_NITRO_CORE}/Sources/ReactNitroURL/HybridNativeURL.cpp"
  "${REACT_NITRO_CORE}/Sources/ReactNitroURL/HybridNativeURLSearchParams.cpp"
  "${REACT_NITRO_CORE}/android/src/main/cpp/HybridPerformance.cpp"
  "${REACT_NITRO_CORE}/android/src/main/cpp/HybridLogger.cpp"
)
target_include_directories(ReactNitroCore PUBLIC "${REACT_NITRO_CORE}/android/src/main/cpp/include")

add_library(ReactNitroRuntime SHARED
  src/main/cpp/OnLoad.cpp
  src/main/cpp/AndroidRuntime.cpp
  src/main/cpp/AndroidDispatcher.cpp
  src/main/cpp/LayoutNode.cpp
  "${REACT_NITRO_RUNTIME}/Sources/ReactNitroRuntimeCxx/MappedFileBuffer.cpp"
)
target_include_directories(ReactNitroRuntime PRIVATE "${REACT_NITRO_RUNTIME}/Sources/ReactNitroRuntimeCxx" "${REACT_NITRO_RUNTIME}/Sources/ReactNitroRuntimeCxx/include")
target_link_libraries(ReactNitroRuntime PRIVATE ReactNitroLayout NitroLayoutProvider ReactNitroCore ReactNitroNetworking ReactNitroRenderer ReactNitroNavigation NitroModules)
if(REACT_NITRO_FRAMEWORK_SOURCE)
  set_source_files_properties("${REACT_NITRO_FRAMEWORK_SOURCE}" PROPERTIES
    GENERATED TRUE
    COMPILE_DEFINITIONS "STATIC_HERMES;NDEBUG"
    COMPILE_OPTIONS "-std=gnu11;-fno-strict-aliasing;-fno-strict-overflow"
    INCLUDE_DIRECTORIES "${REACT_NITRO_HERMES}/hermes/include;${CMAKE_CURRENT_BINARY_DIR}/hermes/lib/config"
  )
  target_sources(ReactNitroRuntime PRIVATE "${REACT_NITRO_FRAMEWORK_SOURCE}")
  target_compile_definitions(ReactNitroRuntime PRIVATE REACT_NITRO_STATIC_FRAMEWORK)
endif()
if(REACT_NITRO_DEV_TOOLS)
  target_link_libraries(ReactNitroRuntime PRIVATE ReactNitroDev)
  target_compile_definitions(ReactNitroRuntime PRIVATE REACT_NITRO_DEV_TOOLS)
endif()

target_sources(ReactNitroRuntime PRIVATE "${REACT_NITRO_RENDERER}/android/src/main/cpp/ImagePixels.cpp")
target_include_directories(ReactNitroRuntime PRIVATE "${REACT_NITRO_RENDERER}/android/src/main/cpp")
target_link_libraries(ReactNitroRuntime PRIVATE jnigraphics)

include("${REACT_NITRO_CONFIG_DIRECTORY}/modules.cmake")
target_sources(ReactNitroRuntime PRIVATE "${REACT_NITRO_CONFIG_DIRECTORY}/ReactNitroAppOnLoad.cpp")
target_include_directories(ReactNitroRuntime PRIVATE "${REACT_NITRO_CONFIG_DIRECTORY}")
