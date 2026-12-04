# Builds the libraries in nitro-hermes-android. Run `bun scripts/hermesAndroid.ts` rather than this project.
cmake_minimum_required(VERSION 3.22.1)
project(NitroHermesAndroid LANGUAGES C CXX ASM)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
include("${CMAKE_CURRENT_SOURCE_DIR}/options.cmake")
add_subdirectory("${CMAKE_CURRENT_SOURCE_DIR}/../hermes" hermes EXCLUDE_FROM_ALL)
