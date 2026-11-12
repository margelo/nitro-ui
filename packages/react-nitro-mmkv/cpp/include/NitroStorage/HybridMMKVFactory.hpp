#pragma once

#include <NitroStorage/HybridMMKVFactorySpec.hpp>
#include <NitroStorage/HybridMMKVSpec.hpp>

namespace margelo::nitro::storage {

class HybridMMKVFactory final : public HybridMMKVFactorySpec {
public:
  static std::shared_ptr<HybridMMKVSpec> create(const std::string& id);
};

} // namespace margelo::nitro::storage
