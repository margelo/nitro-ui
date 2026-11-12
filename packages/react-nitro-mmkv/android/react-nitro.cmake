find_package(mmkv REQUIRED CONFIG)

target_sources(NitroStorage PRIVATE
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/HybridMMKV.cpp"
  "${CMAKE_CURRENT_LIST_DIR}/../cpp/HybridMMKVFactory.cpp"
)
target_include_directories(NitroStorage PRIVATE "${CMAKE_CURRENT_LIST_DIR}/../cpp/include")
target_link_libraries(NitroStorage mmkv::mmkv)
