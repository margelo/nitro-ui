#include <NitroModulesCxx/StackTrace.hpp>
#include <algorithm>
#include <array>
#include <cstdlib>
#include <mutex>
#include <sstream>

#if __has_include(<execinfo.h>)
#include <execinfo.h>
#endif
#if __has_include(<dlfcn.h>)
#include <dlfcn.h>
#endif
#if __has_include(<cxxabi.h>)
#include <cxxabi.h>
#endif
#if defined(__APPLE__)
#include <mach-o/loader.h>
#endif

namespace margelo::nitro {

namespace {

#if defined(__APPLE__)
  std::string getImageUUID(const void* baseAddress) {
    const auto* header = static_cast<const mach_header*>(baseAddress);
    size_t headerSize;
    if (header->magic == MH_MAGIC_64) {
      headerSize = sizeof(mach_header_64);
    } else if (header->magic == MH_MAGIC) {
      headerSize = sizeof(mach_header);
    } else {
      return {};
    }

    const auto* commandBytes = static_cast<const uint8_t*>(baseAddress) + headerSize;
    size_t remaining = header->sizeofcmds;
    for (uint32_t i = 0; i < header->ncmds && remaining >= sizeof(load_command); ++i) {
      const auto* command = reinterpret_cast<const load_command*>(commandBytes);
      if (command->cmdsize < sizeof(load_command) || command->cmdsize > remaining) {
        break;
      }
      if (command->cmd == LC_UUID && command->cmdsize >= sizeof(uuid_command)) {
        const auto* uuid = reinterpret_cast<const uuid_command*>(command);
        constexpr char hex[] = "0123456789ABCDEF";
        std::string result;
        result.reserve(36);
        for (size_t byte = 0; byte < sizeof(uuid->uuid); ++byte) {
          if (byte == 4 || byte == 6 || byte == 8 || byte == 10) {
            result += '-';
          }
          result += hex[uuid->uuid[byte] >> 4];
          result += hex[uuid->uuid[byte] & 0xf];
        }
        return result;
      }
      commandBytes += command->cmdsize;
      remaining -= command->cmdsize;
    }
    return {};
  }
#endif

  std::string demangle(const char* symbol) {
#if __has_include(<cxxabi.h>)
    int status;
    std::unique_ptr<char, decltype(&std::free)> demangled(abi::__cxa_demangle(symbol, nullptr, nullptr, &status), &std::free);
    if (status == 0 && demangled != nullptr) {
      return demangled.get();
    }
#endif
    return symbol;
  }

  StackTrace::Frame resolveFrame(void* address) {
    StackTrace::Frame frame;
    frame.programCounter = reinterpret_cast<uintptr_t>(address);
    // backtrace() returns return addresses. Looking up the preceding byte selects
    // the call instruction, even when the return address starts the next symbol.
    frame.symbolicationAddress = frame.programCounter == 0 ? 0 : frame.programCounter - 1;
#if __has_include(<dlfcn.h>)
    Dl_info info{};
    if (dladdr(reinterpret_cast<void*>(frame.symbolicationAddress), &info) != 0 && info.dli_fbase != nullptr) {
      frame.imageLoadAddress = reinterpret_cast<uintptr_t>(info.dli_fbase);
      frame.imageOffset = frame.symbolicationAddress - frame.imageLoadAddress;
      if (info.dli_fname != nullptr) {
        frame.imagePath = info.dli_fname;
        size_t separator = frame.imagePath.find_last_of('/');
        frame.imageName = frame.imagePath.substr(separator == std::string::npos ? 0 : separator + 1);
      }
      if (info.dli_sname != nullptr) {
        frame.symbol = demangle(info.dli_sname);
        frame.symbolOffset = frame.symbolicationAddress - reinterpret_cast<uintptr_t>(info.dli_saddr);
      }
#if defined(__APPLE__)
      frame.imageUUID = getImageUUID(info.dli_fbase);
#endif
    }
#endif
    return frame;
  }

} // namespace

struct StackTrace::State final {
  explicit State(Origin origin) : origin(origin) {}

  Origin origin;
  std::vector<void*> addresses;
  std::once_flag resolve;
  std::vector<Frame> frames;
  std::once_flag format;
  std::string text;
};

StackTrace::StackTrace(std::shared_ptr<State> state) : _state(std::move(state)) {}

// Keep capture itself as a real frame so skipping it does not discard the caller.
[[gnu::noinline]] StackTrace StackTrace::capture(Origin origin, size_t skip) {
  auto state = std::make_shared<State>(origin);
#if __has_include(<execinfo.h>)
  std::array<void*, 64> addresses;
  size_t count = static_cast<size_t>(backtrace(addresses.data(), static_cast<int>(addresses.size())));
  size_t start = std::min(skip, count);
  if (start < count) {
    ++start; // capture()
  }
  state->addresses.assign(addresses.begin() + start, addresses.begin() + count);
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
  return _state->addresses.empty();
}

StackTrace StackTrace::trimmedTo(const StackTrace& boundary) const {
  size_t count = _state->addresses.size();
  size_t boundaryCount = boundary._state->addresses.size();
  while (count > 0 && boundaryCount > 0 && _state->addresses[count - 1] == boundary._state->addresses[boundaryCount - 1]) {
    --count;
    --boundaryCount;
  }
  if (count == _state->addresses.size()) {
    return *this;
  }
  auto state = std::make_shared<State>(_state->origin);
  state->addresses.assign(_state->addresses.begin(), _state->addresses.begin() + count);
  return StackTrace(std::move(state));
}

const std::vector<StackTrace::Frame>& StackTrace::getFrames() const {
  std::call_once(_state->resolve, [this] {
    std::vector<Frame> frames;
    frames.reserve(_state->addresses.size());
    for (void* address : _state->addresses) {
      frames.push_back(resolveFrame(address));
    }
    _state->frames = std::move(frames);
  });
  return _state->frames;
}

const std::string& StackTrace::toString() const {
  std::call_once(_state->format, [this] {
    std::ostringstream stream;
    bool first = true;
    for (const Frame& frame : getFrames()) {
      if (!first) {
        stream << '\n';
      }
      first = false;
      stream << "    at " << (frame.symbol.empty() ? "<unknown>" : frame.symbol) << " (";
      if (!frame.imagePath.empty()) {
        stream << frame.imageName << "+0x" << std::hex << frame.imageOffset;
      } else {
        stream << "0x" << std::hex << frame.symbolicationAddress;
      }
      stream << ')';
    }
    _state->text = stream.str();
  });
  return _state->text;
}

} // namespace margelo::nitro
