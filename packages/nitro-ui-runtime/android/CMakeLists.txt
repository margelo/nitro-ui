cmake_minimum_required(VERSION 3.22.1)
project(NitroUIAndroid LANGUAGES C CXX ASM)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
include("${NITRO_UI_CONFIG_DIRECTORY}/config.cmake")
set(NITRO "${NITRO_CORE}/native")
find_package(fbjni REQUIRED CONFIG)

include("${NITRO_HERMES}/android/hermes.cmake")

add_subdirectory("${NITRO_UI_LAYOUT}" layout EXCLUDE_FROM_ALL)
# Static Hermes uses NDEBUG to select the VM object layout.
target_compile_definitions(NitroUILayout PRIVATE $<$<CONFIG:Debug>:NDEBUG>)
add_subdirectory("${NITRO_UI_LAYOUT_PROVIDER}" layout-provider EXCLUDE_FROM_ALL)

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
target_compile_definitions(NitroModules PUBLIC NITRO_UI_CORE_VERSION="${NITRO_UI_CORE_VERSION}")
target_include_directories(NitroModules PUBLIC "${CMAKE_CURRENT_BINARY_DIR}/include" "${NITRO}/cpp/include" "${NITRO}/android/src/main/cpp" "${NITRO}/android/src/main/cpp/core" "${NITRO}/android/src/main/cpp/utils" "${NITRO}/android/src/main/cpp/threading")
target_link_libraries(NitroModules PUBLIC jsi fbjni::fbjni android log)
set(nitro-core_DIR "${CMAKE_CURRENT_SOURCE_DIR}/cmake/nitro-core")

set(NITRO_UI_NETWORKING "${NITRO_NETWORKING}")
set(NITRO_UI_MODULES Core Networking Renderer Navigation)
# Gradle sets this for Debug builds, the only ones with the dev tools.
if(NITRO_UI_DEV_TOOLS)
  list(APPEND NITRO_UI_MODULES Dev)
endif()
foreach(MODULE IN LISTS NITRO_UI_MODULES)
  string(TOUPPER "${MODULE}" PACKAGE_NAME)
  set(GENERATED "${NITRO_UI_${PACKAGE_NAME}}/nitrogen/generated")
  add_library(NitroUI${MODULE} STATIC)
  include("${GENERATED}/android/NitroUI${MODULE}+autolinking.cmake")
  target_include_directories(NitroUI${MODULE} PUBLIC "${GENERATED}/shared/c++/include" "${GENERATED}/android/c++/include" "${GENERATED}/android/include")
endforeach()
include("${NITRO_UI_NETWORKING}/android/CMakeLists.txt")
target_link_libraries(NitroUINavigation NitroUIRenderer)

set(SIMDUTF_SWIFT "${NITRO_UI_CORE}/third-party/simdutf-swift")
set(CSIMDUTF "${SIMDUTF_SWIFT}/Sources/CSimdUTF")
add_library(NitroUISimdUTF STATIC "${CSIMDUTF}/SimdUTFCAPI.cpp" "${CSIMDUTF}/SimdUTFImplementation.cpp")
target_compile_definitions(NitroUISimdUTF PRIVATE SIMDUTF_SWIFT_ENABLE_UTF8=1 SIMDUTF_SWIFT_ENABLE_UTF16=1)
target_include_directories(NitroUISimdUTF PUBLIC "${CSIMDUTF}/include" PRIVATE "${SIMDUTF_SWIFT}/simdutf/include" "${SIMDUTF_SWIFT}/simdutf/src")
target_link_libraries(NitroUICore NitroUISimdUTF)

set(ADA_URL "${NITRO_UI_CORE}/third-party/ada")
target_compile_definitions(NitroUICore PRIVATE ADA_INCLUDE_URL_PATTERN=0)
target_include_directories(NitroUICore PRIVATE "${ADA_URL}/include" "${NITRO_UI_CORE}/Sources/NitroUIURL/include")
target_sources(NitroUICore PRIVATE
  "${ADA_URL}/src/ada.cpp"
  "${NITRO_UI_CORE}/Sources/NitroUIURL/HybridNativeURL.cpp"
  "${NITRO_UI_CORE}/Sources/NitroUIURL/HybridNativeURLSearchParams.cpp"
  "${NITRO_UI_CORE}/android/src/main/cpp/HybridPerformance.cpp"
  "${NITRO_UI_CORE}/android/src/main/cpp/HybridLogger.cpp"
)
target_include_directories(NitroUICore PUBLIC "${NITRO_UI_CORE}/android/src/main/cpp/include")

add_library(NitroUIRuntime SHARED
  src/main/cpp/OnLoad.cpp
  src/main/cpp/AndroidRuntime.cpp
  src/main/cpp/AssetBuffer.cpp
  src/main/cpp/AndroidDispatcher.cpp
  src/main/cpp/LayoutNode.cpp
  "${NITRO_UI_RUNTIME}/Sources/NitroUIRuntimeCxx/MappedFileBuffer.cpp"
)
target_include_directories(NitroUIRuntime PRIVATE "${NITRO_UI_RUNTIME}/Sources/NitroUIRuntimeCxx" "${NITRO_UI_RUNTIME}/Sources/NitroUIRuntimeCxx/include")
target_link_libraries(NitroUIRuntime PRIVATE NitroUILayout NitroLayoutProvider NitroUICore NitroUINetworking NitroUIRenderer NitroUINavigation NitroModules)
if(NITRO_UI_FRAMEWORK_SOURCE)
  set_source_files_properties("${NITRO_UI_FRAMEWORK_SOURCE}" PROPERTIES
    GENERATED TRUE
    COMPILE_DEFINITIONS "STATIC_HERMES;NDEBUG"
    COMPILE_OPTIONS "-std=gnu11;-fno-strict-aliasing;-fno-strict-overflow"
    INCLUDE_DIRECTORIES "${NITRO_HERMES}/hermes/include;${NITRO_HERMES_CONFIG}"
  )
  target_sources(NitroUIRuntime PRIVATE "${NITRO_UI_FRAMEWORK_SOURCE}")
  target_compile_definitions(NitroUIRuntime PRIVATE NITRO_UI_STATIC_FRAMEWORK)
endif()
if(NITRO_UI_DEV_TOOLS)
  target_link_libraries(NitroUIRuntime PRIVATE NitroUIDev)
  target_compile_definitions(NitroUIRuntime PRIVATE NITRO_UI_DEV_TOOLS)
endif()

target_sources(NitroUIRuntime PRIVATE "${NITRO_UI_RENDERER}/android/src/main/cpp/ImagePixels.cpp")
target_include_directories(NitroUIRuntime PRIVATE "${NITRO_UI_RENDERER}/android/src/main/cpp")
target_link_libraries(NitroUIRuntime PRIVATE jnigraphics android)

include("${NITRO_UI_CONFIG_DIRECTORY}/modules.cmake")
target_sources(NitroUIRuntime PRIVATE "${NITRO_UI_CONFIG_DIRECTORY}/NitroUIAppOnLoad.cpp")
target_include_directories(NitroUIRuntime PRIVATE "${NITRO_UI_CONFIG_DIRECTORY}")
