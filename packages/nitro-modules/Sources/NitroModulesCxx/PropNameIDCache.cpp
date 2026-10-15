//
//  PropNameIDCache.cpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 17.10.25.
//

#include <NitroModulesCxx/JSICache.hpp>
#include <NitroModulesCxx/PropNameIDCache.hpp>

namespace margelo::nitro {

using namespace facebook;

std::unordered_map<jsi::Runtime*, PropNameIDCache::CacheMap> PropNameIDCache::_cache;

const jsi::PropNameID& PropNameIDCache::get(jsi::Runtime& runtime, const std::string& value) {
  return get(runtime, std::string_view(value));
}

const jsi::PropNameID& PropNameIDCache::get(jsi::Runtime& runtime, std::string_view value) {
  CacheMap& cache = _cache[&runtime];
  const auto& cachedName = cache.find(value);
  if (cachedName != cache.end()) {
    // cache warm!
    const BorrowingReference<jsi::PropNameID>& value = cachedName->second;
    if (value != nullptr) {
      // Reference is still alive - return it.
      return *value;
    }
    // Reference is dead (e.g. runtime was recreated), re-create it.
  }

  // not cached - create the jsi::PropNameID...
  auto propName = jsi::PropNameID::forUtf8(runtime, reinterpret_cast<const uint8_t*>(value.empty() ? "" : value.data()), value.size());
  auto jsiCache = JSICache::getOrCreateCache(runtime);
  auto sharedPropName = jsiCache.makeShared(std::move(propName));

  // store it in cache...
  cache.insert_or_assign(std::string(value), sharedPropName);

  // return it!
  return *sharedPropName;
}

} // namespace margelo::nitro
