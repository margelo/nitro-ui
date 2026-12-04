#pragma once

#include <android/asset_manager.h>
#include <fbjni/fbjni.h>
#include <jsi/jsi.h>
#include <string>

namespace margelo::nitro::runtime {

using namespace margelo;
using namespace facebook;

// Uncompressed assets are mapped from the APK; compressed assets are inflated into memory.
class AssetBuffer final : public jsi::Buffer {
public:
  AssetBuffer(jni::alias_ref<jni::JObject> assets, const std::string& name);
  AssetBuffer(const AssetBuffer&) = delete;
  AssetBuffer& operator=(const AssetBuffer&) = delete;
  ~AssetBuffer() override;

  size_t size() const override;
  const uint8_t* data() const override;

private:
  jni::global_ref<jni::JObject> _assets;
  AAsset* _asset = nullptr;
  const uint8_t* _data = nullptr;
  size_t _size = 0;
};

} // namespace margelo::nitro::runtime
