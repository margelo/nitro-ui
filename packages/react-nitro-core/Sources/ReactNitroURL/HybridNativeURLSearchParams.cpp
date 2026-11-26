#include <ReactNitroCore/HybridNativeURLSearchParams.hpp>

namespace margelo::nitro::core {
namespace {

// Form decoding produces bytes. Web IDL exposes UTF-8 decoded scalar values,
// including one replacement character for each malformed subsequence.
std::optional<std::string> repairUTF8(std::string_view input) {
  std::string repaired;
  size_t copied = 0;
  size_t cursor = 0;
  while (cursor < input.size()) {
    const size_t start = cursor;
    const uint8_t lead = input[cursor++];
    if (lead < 0x80) continue;
    if (lead >= 0xc2 && lead <= 0xf4) {
      size_t remaining = 1;
      if (lead >= 0xf0) remaining = 3;
      else if (lead >= 0xe0) remaining = 2;
      uint8_t lower = 0x80;
      uint8_t upper = 0xbf;
      if (lead == 0xe0) lower = 0xa0;
      if (lead == 0xed) upper = 0x9f;
      if (lead == 0xf0) lower = 0x90;
      if (lead == 0xf4) upper = 0x8f;
      while (remaining > 0 && cursor < input.size()) {
        const uint8_t next = input[cursor];
        if (next < lower || next > upper) break;
        ++cursor;
        --remaining;
        lower = 0x80;
        upper = 0xbf;
      }
      if (remaining == 0) continue;
    }
    repaired.append(input.substr(copied, start - copied));
    repaired.append("\xef\xbf\xbd");
    copied = cursor;
  }
  if (copied == 0) return std::nullopt;
  repaired.append(input.substr(copied));
  return repaired;
}

} // namespace

void HybridNativeURLSearchParams::reset(const std::string& query) {
  _params = ada::url_search_params(query);
  if (query.find('%') == std::string::npos) return;

  std::optional<ada::url_search_params> repaired;
  for (auto it = _params.begin(); it != _params.end(); ++it) {
    const auto& [key, value] = *it;
    auto decodedKey = repairUTF8(key);
    auto decodedValue = repairUTF8(value);
    if (!repaired && (decodedKey || decodedValue)) {
      repaired.emplace();
      for (auto prior = _params.begin(); prior != it; ++prior) {
        repaired->append(prior->first, prior->second);
      }
    }
    if (repaired) repaired->append(decodedKey ? *decodedKey : key, decodedValue ? *decodedValue : value);
  }
  if (repaired) _params = std::move(*repaired);
}

} // namespace margelo::nitro::core
