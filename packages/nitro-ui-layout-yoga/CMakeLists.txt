cmake_minimum_required(VERSION 3.22.1)
project(NitroLayoutYoga LANGUAGES CXX)

add_subdirectory(yoga/yoga)
add_library(NitroLayoutYoga STATIC Sources/Layout.cpp)
add_library(NitroLayoutProvider ALIAS NitroLayoutYoga)
target_compile_features(NitroLayoutYoga PRIVATE cxx_std_20)
target_link_libraries(NitroLayoutYoga PUBLIC NitroLayout PRIVATE yogacore)
