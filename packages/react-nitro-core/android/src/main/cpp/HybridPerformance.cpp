#include <ReactNitroCore/HybridPerformance.hpp>
#include <chrono>
#include <ctime>

namespace margelo::nitro::core {
namespace {
  uint64_t uptimeNanoseconds() {
    timespec time{};
    clock_gettime(CLOCK_BOOTTIME, &time);
    return static_cast<uint64_t>(time.tv_sec) * 1'000'000'000 + time.tv_nsec;
  }
} // namespace
HybridPerformance::HybridPerformance() : _monotonicOrigin(uptimeNanoseconds()) {
  const auto wallTime = std::chrono::system_clock::now().time_since_epoch();
  _timeOrigin = std::chrono::duration<double, std::milli>(wallTime).count();
}
double HybridPerformance::getTimeOrigin() {
  return _timeOrigin;
}
double HybridPerformance::now() {
  return static_cast<double>(uptimeNanoseconds() - _monotonicOrigin) / 1'000'000;
}
} // namespace margelo::nitro::core
