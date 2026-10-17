#include <NitroModulesCxx/StackTrace.hpp>
#include <algorithm>
#include <array>
#include <cstdlib>
#include <mutex>
#include <vector>

#if __has_include(<execinfo.h>)
#include <execinfo.h>
#endif

namespace margelo::nitro {

struct StackTrace::State final {
  explicit State(Origin origin) : origin(origin) {}

  Origin origin;
  std::vector<void*> frames;
  std::once_flag symbolicate;
  std::string text;
};

StackTrace::StackTrace(std::shared_ptr<State> state) : _state(std::move(state)) {}

// Keep capture itself as a real frame so skipping it does not discard the caller.
[[gnu::noinline]] StackTrace StackTrace::capture(Origin origin, size_t skip) {
  auto state = std::make_shared<State>(origin);
#if __has_include(<execinfo.h>)
  std::array<void*, 64> frames;
  size_t count = static_cast<size_t>(backtrace(frames.data(), static_cast<int>(frames.size())));
  size_t start = std::min(skip, count);
  if (start < count) {
    ++start; // capture()
  }
  state->frames.assign(frames.begin() + start, frames.begin() + count);
#else
  // Additional platform backends can be added without changing Error storage.
  (void)skip;
#endif
  return StackTrace(std::move(state));
}

StackTrace::Origin StackTrace::getOrigin() const {
  return _state->origin;
}

bool StackTrace::empty() const {
  return _state->frames.empty();
}

const std::string& StackTrace::toString() const {
  std::call_once(_state->symbolicate, [this] {
#if __has_include(<execinfo.h>)
    if (_state->frames.empty()) {
      return;
    }
    std::unique_ptr<char*, decltype(&std::free)> symbols(backtrace_symbols(_state->frames.data(), static_cast<int>(_state->frames.size())),
                                                         &std::free);
    if (symbols == nullptr) {
      return;
    }
    std::string text;
    for (size_t i = 0; i < _state->frames.size(); ++i) {
      if (i != 0) {
        text += '\n';
      }
      text += symbols.get()[i];
    }
    _state->text = std::move(text);
#endif
  });
  return _state->text;
}

} // namespace margelo::nitro
