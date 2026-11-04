#pragma once
#include <ReactNitroCore/HybridPerformanceSpec.hpp>
#include <cstdint>

namespace margelo::nitro::core {
class HybridPerformance final : public HybridPerformanceSpec {
public:
  HybridPerformance();
  double getTimeOrigin() override;
  double now() override;

private:
  uint64_t _monotonicOrigin;
  double _timeOrigin;
};
} // namespace margelo::nitro::core
