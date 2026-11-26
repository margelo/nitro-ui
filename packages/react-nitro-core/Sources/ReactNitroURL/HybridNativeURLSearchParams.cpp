#include <CSimdUTF.h>
#include <ReactNitroCore/HybridNativeURLSearchParams.hpp>

namespace margelo::nitro::core {
namespace {

std::optional<std::string> replaceInvalidUTF8(std::string_view input) {
  const auto length = simdutf_utf16_length_from_utf8_with_replacement(input.data(), input.size());
  if (length.error == SIMDUTF_ERROR_SUCCESS) return std::nullopt;

  std::vector<uint16_t> utf16(length.count);
  simdutf_convert_utf8_to_utf16_with_replacement_with_result(input.data(), input.size(), utf16.data(), &length);
  const size_t byteCount = simdutf_utf8_length_from_utf16(utf16.data(), utf16.size());
  std::string result(byteCount, '\0');
  simdutf_convert_valid_utf16_to_utf8(utf16.data(), utf16.size(), result.data());
  return result;
}

} // namespace

void HybridNativeURLSearchParams::reset(const std::string& query) {
  _params = ada::url_search_params(query);
  if (query.find('%') == std::string::npos) return;

  std::optional<ada::url_search_params> repaired;
  for (auto it = _params.begin(); it != _params.end(); ++it) {
    const auto& [key, value] = *it;
    auto decodedKey = replaceInvalidUTF8(key);
    auto decodedValue = replaceInvalidUTF8(value);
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
