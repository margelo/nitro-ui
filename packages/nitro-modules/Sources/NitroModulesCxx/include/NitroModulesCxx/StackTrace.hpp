#pragma once

#include <cstddef>
#include <memory>
#include <string>

namespace margelo::nitro {

/**
 * A snapshot of up to 64 native frames. Copies share the snapshot and its lazily
 * symbolicated text. A bridge snapshot cannot recover frames already unwound.
 */
class StackTrace final {
public:
  enum class Origin { Construction, Bridge };

  static StackTrace capture(Origin origin = Origin::Construction, size_t skip = 0);

  Origin getOrigin() const;
  bool empty() const;
  const std::string& toString() const [[clang::lifetimebound]];

private:
  struct State;
  explicit StackTrace(std::shared_ptr<State> state);
  std::shared_ptr<State> _state;
};

} // namespace margelo::nitro
