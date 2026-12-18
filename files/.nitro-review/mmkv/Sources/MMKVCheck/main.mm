#include <NitroStorage/MMKVPlatform.hpp>
#include <MMKVCore/MMKV.h>
#import <Foundation/Foundation.h>
#include <cstdio>
#include <exception>
#include <string>
#include <string_view>

using namespace margelo::nitro::storage;
static const std::string kId = "nitro-ui-storage-review";

// Same call as HybridMMKV::openStore makes for an App Group.
static mmkv::MMKV* openShared(const std::string& directory) {
  return mmkv::MMKV::mmkvWithID(kId, mmkv::MMKV_MULTI_PROCESS, nullptr, &directory);
}

int main(int argc, char** argv) {
  if (argc < 3) return 2;
  initializeMMKVPlatform();
  std::string mode = argv[1];
  if (mode == "dir") {
    try {
      printf("dir=%s\n", appGroupMMKVDirectory(argv[2]).c_str());
    } catch (const std::exception& e) {
      printf("dir_threw=%s\n", e.what());
    }
    return 0;
  }
  std::string directory = argv[2];
  auto* shared = openShared(directory);
  if (shared == nullptr) {
    printf("open_failed\n");
    return 1;
  }
  std::string_view key = "focus";
  if (mode == "write") {
    if (argc < 4) return 2;
    std::string_view value = argv[3];
    bool ok = shared->set(value, key);
    shared->sync();
    printf("write_ok=%d count=%zu\n", ok ? 1 : 0, (size_t)shared->count());
    return ok ? 0 : 1;
  }
  if (mode == "read") {
    std::string value;
    bool found = shared->getString(key, value);
    printf("read_found=%d value=%s\n", found ? 1 : 0, value.c_str());
    auto* local = mmkv::MMKV::mmkvWithID(kId);
    bool distinct = local != nullptr && local != shared && !local->containsKey(key);
    printf("default_store_distinct=%d\n", distinct ? 1 : 0);
    return (found && value == "Ship widgets" && distinct) ? 0 : 1;
  }
  return 2;
}
