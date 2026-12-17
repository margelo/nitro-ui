target_include_directories(NitroOTA PRIVATE "${CMAKE_CURRENT_LIST_DIR}/../cpp/include")
target_link_libraries(NitroOTA NitroBundleStorage QuickCrypto z android)
