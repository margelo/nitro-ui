#pragma once

#include <cstddef>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace margelo::nitro {

/**
 * A snapshot of up to 64 native return addresses. Copies share their immutable
 * snapshot and lazily resolved image/symbol metadata. Native file names and line
 * numbers require external debug information and are not resolved at runtime.
 * A bridge snapshot cannot recover frames already unwound.
 */
class StackTrace final {
public:
  enum class Origin { Construction, Bridge };

  struct Frame final {
    // Exact captured return address, before adjusting to the calling instruction.
    uintptr_t programCounter = 0;
    // The byte before the return address, used for symbol and source lookup.
    uintptr_t symbolicationAddress = 0;
    uintptr_t imageLoadAddress = 0;
    // Offsets refer to symbolicationAddress, not the unadjusted return address.
    uintptr_t imageOffset = 0;
    uintptr_t symbolOffset = 0;
    std::string imagePath;
    std::string imageName;
    // Mach-O UUID on Apple; empty if the image has no supported identifier.
    std::string imageUUID;
    std::string symbol;
  };

  static StackTrace capture(Origin origin = Origin::Construction, size_t skip = 0);

  Origin getOrigin() const;
  bool empty() const;
  /** Remove the shared outer frames without changing this snapshot or boundary. */
  StackTrace trimmedTo(const StackTrace& boundary) const;
  const std::vector<Frame>& getFrames() const [[clang::lifetimebound]];
  const std::string& toString() const [[clang::lifetimebound]];

private:
  struct State;
  explicit StackTrace(std::shared_ptr<State> state);
  std::shared_ptr<State> _state;
};

} // namespace margelo::nitro
