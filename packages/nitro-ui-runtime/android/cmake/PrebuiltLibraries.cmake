# The static libraries this SDK defines: the ones in the runtime's directory and in the directories it added, at the
# point where this file is included, which is before the app's modules. Hermes' own are inside libhermesvm.so.
function(nitro_ui_static_libraries ROOT RESULT)
  set(LIBRARIES "")
  get_property(DEFINED DIRECTORY "${ROOT}" PROPERTY BUILDSYSTEM_TARGETS)
  foreach(LIBRARY IN LISTS DEFINED)
    get_target_property(KIND ${LIBRARY} TYPE)
    if(KIND STREQUAL "STATIC_LIBRARY")
      list(APPEND LIBRARIES ${LIBRARY})
    endif()
  endforeach()
  get_property(SUBDIRECTORIES DIRECTORY "${ROOT}" PROPERTY SUBDIRECTORIES)
  foreach(SUBDIRECTORY IN LISTS SUBDIRECTORIES)
    if(SUBDIRECTORY STREQUAL NITRO_HERMES_SOURCE)
      continue()
    endif()
    nitro_ui_static_libraries("${SUBDIRECTORY}" NESTED)
    list(APPEND LIBRARIES ${NESTED})
  endforeach()
  set(${RESULT} "${LIBRARIES}" PARENT_SCOPE)
endfunction()
nitro_ui_static_libraries("${CMAKE_CURRENT_SOURCE_DIR}" NITRO_UI_LIBRARIES)

# `scripts/prebuildAndroid.ts` archives those libraries for an ABI and build type. It reads where the build puts each
# one from this file, as `<target>\t<archive>` lines, and names its copy after the target.
set(NITRO_UI_LIBRARY_FILES "")
foreach(LIBRARY IN LISTS NITRO_UI_LIBRARIES)
  string(APPEND NITRO_UI_LIBRARY_FILES "${LIBRARY}\t$<TARGET_FILE:${LIBRARY}>\n")
endforeach()
file(GENERATE OUTPUT "${CMAKE_CURRENT_BINARY_DIR}/nitro-ui-libraries.txt" CONTENT "${NITRO_UI_LIBRARY_FILES}")

# `nitro-ui prepare` sets NITRO_UI_PREBUILT_LIBRARIES to the directory of those archives. A library that has one there
# compiles one empty source in place of its own and hands the archive to whatever links it, so its include directories
# and definitions stay as declared. App modules and the runtime's own sources still compile.
if(NOT NITRO_UI_PREBUILT_LIBRARIES)
  return()
endif()
get_target_property(NITRO_UI_LAYOUT_PROVIDER_LIBRARY NitroLayoutProvider ALIASED_TARGET)
foreach(LIBRARY IN LISTS NITRO_UI_LIBRARIES)
  set(ARCHIVE "${NITRO_UI_PREBUILT_LIBRARIES}/${ANDROID_ABI}/${CMAKE_BUILD_TYPE}/lib${LIBRARY}.a")
  if(NOT EXISTS "${ARCHIVE}")
    continue()
  endif()
  # The archive of the layout provider is the SDK's default one.
  if(LIBRARY STREQUAL NITRO_UI_LAYOUT_PROVIDER_LIBRARY AND NOT NITRO_UI_PREBUILT_LAYOUT_PROVIDER)
    continue()
  endif()
  set_property(TARGET ${LIBRARY} PROPERTY SOURCES "${CMAKE_CURRENT_LIST_DIR}/PrebuiltLibrary.c")
  # The archive goes first, so the libraries it needs still follow it on the link line.
  get_target_property(LINKED ${LIBRARY} INTERFACE_LINK_LIBRARIES)
  if(LINKED)
    set_property(TARGET ${LIBRARY} PROPERTY INTERFACE_LINK_LIBRARIES "${ARCHIVE};${LINKED}")
  else()
    set_property(TARGET ${LIBRARY} PROPERTY INTERFACE_LINK_LIBRARIES "${ARCHIVE}")
  endif()
endforeach()
