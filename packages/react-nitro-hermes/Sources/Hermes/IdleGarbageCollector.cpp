#include <ReactNitroHermes/IdleGarbageCollector.hpp>
#include <hermes/VM/Runtime.h>
#include <hermes/hermes.h>

namespace margelo::nitro::hermes {

namespace {

  // Starting heuristics: avoid checking the heap every frame or collecting after
  // small amounts of work. These values have not been tuned on physical devices.
  constexpr auto minimumObservationInterval = std::chrono::seconds(1);
  constexpr uint64_t minimumAllocatedBytes = 256 * 1024;

  ::hermes::vm::Runtime& getVM(facebook::hermes::HermesRuntime& runtime) {
    // This package compiles the adapter with the pinned VM's headers and settings.
    return *static_cast<::hermes::vm::Runtime*>(runtime.getVMRuntimeUnsafe());
  }

} // namespace

IdleGarbageCollector::IdleGarbageCollector(facebook::hermes::HermesRuntime& runtime) : _runtime(runtime) {
  ::hermes::vm::GCBase::HeapInfo info;
  getVM(_runtime).getHeap().getHeapInfo(info);
  _allocationBaseline = info.totalAllocatedBytes;
  _youngCollections = info.youngGenStats.numCollections;
  // Allow the first idle opportunity immediately, then throttle observations.
  _lastObservation = Clock::now() - minimumObservationInterval;
}

bool IdleGarbageCollector::collectIfNeeded() {
  const auto now = Clock::now();
  if (now - _lastObservation < minimumObservationInterval) {
    return false;
  }
  _lastObservation = now;

  auto& vm = getVM(_runtime);
  auto& heap = vm.getHeap();
  ::hermes::vm::GCBase::HeapInfo info;
  heap.getHeapInfo(info);

  if (info.youngGenStats.numCollections != _youngCollections || info.totalAllocatedBytes < _allocationBaseline) {
    // A collection already occurred since the previous observation. Start a new
    // allocation baseline and leave any remaining work to a later idle window.
    _youngCollections = info.youngGenStats.numCollections;
    _allocationBaseline = info.totalAllocatedBytes;
    return false;
  }
  if (info.totalAllocatedBytes - _allocationBaseline < minimumAllocatedBytes) {
    // Keep the baseline so small allocations can accumulate across observations.
    return false;
  }

  using GC = ::hermes::vm::GCBase;
  vm.collectWithOptions("react-nitro-idle", GC::GCOptions{GC::GCType::Minor, GC::GCExecutionPolicy::Sync});
  _allocationBaseline = info.totalAllocatedBytes;
  _youngCollections = heap.getNumYGGCs();
  _lastObservation = Clock::now();
  return true;
}

} // namespace margelo::nitro::hermes
