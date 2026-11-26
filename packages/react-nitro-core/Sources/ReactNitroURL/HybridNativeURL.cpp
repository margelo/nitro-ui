#include <ReactNitroCore/HybridNativeURL.hpp>

namespace margelo::nitro::core {

std::optional<std::shared_ptr<HybridNativeURLSpec>> HybridNativeURL::parse(const std::string& input, const std::optional<std::string>& base) {
  ada::result<ada::url_aggregator> parsedBase;
  if (base.has_value()) {
    parsedBase = ada::parse(*base);
    if (!parsedBase) return std::nullopt;
  }
  auto url = ada::parse(input, base.has_value() ? &*parsedBase : nullptr);
  if (!url) return std::nullopt;
  return std::make_shared<HybridNativeURL>(std::move(*url));
}

bool HybridNativeURL::canParse(const std::string& input, const std::optional<std::string>& base) {
  if (!base.has_value()) return ada::can_parse(input);
  std::string_view baseView(*base);
  return ada::can_parse(input, &baseView);
}

} // namespace margelo::nitro::core
