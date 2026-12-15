cmake_minimum_required(VERSION 3.22.1)
project(NitroLayoutStarlight LANGUAGES C CXX)

# The npm source list also fixes the exact engine translation units we compile.
file(READ "${CMAKE_CURRENT_SOURCE_DIR}/package.json" manifest)
string(JSON count LENGTH "${manifest}" files)
math(EXPR last "${count} - 1")
set(engine_sources)
foreach(index RANGE 0 ${last})
  string(JSON entry GET "${manifest}" files ${index})
  if(entry MATCHES "^lynx/.*\\.(c|cc|cpp)$")
    list(APPEND engine_sources "${entry}")
  endif()
endforeach()
add_library(NitroLayoutStarlight STATIC Sources/Node.cpp Sources/Style.cpp ${engine_sources})
add_library(NitroLayoutProvider ALIAS NitroLayoutStarlight)
target_compile_features(NitroLayoutStarlight PRIVATE cxx_std_20)
target_link_libraries(NitroLayoutStarlight PUBLIC NitroLayout)
target_include_directories(NitroLayoutStarlight PRIVATE Generated lynx)
target_compile_options(NitroLayoutStarlight PRIVATE
  -fno-omit-frame-pointer
  $<$<CONFIG:Debug>:-O2>
)
set_target_properties(NitroLayoutStarlight PROPERTIES CXX_VISIBILITY_PRESET hidden)
