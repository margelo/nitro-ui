#pragma once

#include <chrono>
#include <cstdint>

namespace facebook::hermes {
class HermesRuntime;
}

namespace margelo::nitro::hermes {

/** Requests occasional minor collections when the host has an idle opportunity. */
class IdleGarbageCollector final {
public:
  /** The runtime must outlive this collector. Construct it on the runtime's owner thread. */
  explicit IdleGarbageCollector(facebook::hermes::HermesRuntime& runtime);

  IdleGarbageCollector(const IdleGarbageCollector&) = delete;
  IdleGarbageCollector& operator=(const IdleGarbageCollector&) = delete;

  /**
   * Call on the runtime's owner thread with no JavaScript execution in progress.
   * Returns true when a synchronous minor collection ran. This does not schedule
   * another attempt or limit the collection's duration.
   */
  bool collectIfNeeded();

private:
  using Clock = std::chrono::steady_clock;

  facebook::hermes::HermesRuntime& _runtime;
  Clock::time_point _lastObservation;
  uint64_t _allocationBaseline = 0;
  unsigned _youngCollections = 0;
};

} // namespace margelo::nitro::hermes
