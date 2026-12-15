#include "AssetBuffer.hpp"
#include <android/asset_manager_jni.h>
#include <stdexcept>

namespace margelo::nitro::runtime {

using namespace margelo;
using namespace facebook;

AssetBuffer::AssetBuffer(jni::alias_ref<jni::JObject> assets, const std::string& name)
    : _assets(jni::make_global(assets)) {
  auto manager = AAssetManager_fromJava(jni::Environment::current(), _assets.get());
  _asset = AAssetManager_open(manager, name.c_str(), AASSET_MODE_BUFFER);
  if (_asset == nullptr) {
    throw std::runtime_error("Could not open asset " + name);
  }
  _data = static_cast<const uint8_t*>(AAsset_getBuffer(_asset));
  if (_data == nullptr) {
    AAsset_close(_asset);
    throw std::runtime_error("Could not read asset " + name);
  }
  _size = static_cast<size_t>(AAsset_getLength64(_asset));
}

AssetBuffer::~AssetBuffer() {
  AAsset_close(_asset);
}

size_t AssetBuffer::size() const {
  return _size;
}

const uint8_t* AssetBuffer::data() const {
  return _data;
}

} // namespace margelo::nitro::runtime
