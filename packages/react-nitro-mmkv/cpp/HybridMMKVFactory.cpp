#include <NitroStorage/HybridMMKVFactory.hpp>
#include <NitroStorage/HybridMMKV.hpp>
#include "MMKVCore.hpp"

#include <stdexcept>

namespace margelo::nitro::storage {

std::shared_ptr<HybridMMKVSpec> HybridMMKVFactory::create(const std::string& id) {
  if (id.empty()) {
    throw std::invalid_argument("MMKV ID must be a nonempty string.");
  }
  initializeMMKVPlatform();

  const auto digest = digestMMKVId(id);
  constexpr std::string_view hex = "0123456789abcdef";
  std::string identifier = "react-nitro-storage-";
  identifier.reserve(identifier.size() + digest.size() * 2);
  for (const auto byte : digest) {
    identifier.push_back(hex[byte >> 4]);
    identifier.push_back(hex[byte & 0x0f]);
  }

  auto* store = MMKVStore::mmkvWithID(identifier);
  if (store == nullptr) {
    throw std::runtime_error("Could not open MMKV.");
  }
  return std::make_shared<HybridMMKV>(id, *store);
}

} // namespace margelo::nitro::storage
