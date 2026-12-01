#include <NitroStorage/MMKVPlatform.hpp>

namespace margelo::nitro::storage {
namespace {
// MMKV's Android Java wrapper writes NUL with the JNI byte representation.
constexpr std::string_view encodedNull = "\xc0\x80";
} // namespace

std::string_view encodeMMKVString(std::string_view value, std::string& scratch) {
  const auto firstNull = value.find('\0');
  if (firstNull == std::string_view::npos) return value;

  scratch.clear();
  scratch.reserve(value.size() + 1);
  scratch.append(value.data(), firstNull);
  for (const char character : value.substr(firstNull)) {
    if (character == '\0') {
      scratch.append(encodedNull);
    } else {
      scratch.push_back(character);
    }
  }
  return scratch;
}

void decodeMMKVString(std::string& value) {
  const auto firstNull = value.find(encodedNull);
  if (firstNull == std::string::npos) return;

  constexpr auto encodedLength = encodedNull.size();
  auto writeOffset = firstNull;
  for (auto readOffset = firstNull; readOffset < value.size(); ++writeOffset) {
    const auto comparison = value.compare(readOffset, encodedLength, encodedNull);
    if (comparison == 0) {
      value[writeOffset] = '\0';
      readOffset += encodedLength;
    } else {
      value[writeOffset] = value[readOffset];
      ++readOffset;
    }
  }
  value.resize(writeOffset);
}
} // namespace margelo::nitro::storage
