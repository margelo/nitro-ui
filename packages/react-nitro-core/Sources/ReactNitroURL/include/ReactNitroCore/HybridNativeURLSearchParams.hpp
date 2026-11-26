#pragma once

#include <ReactNitroCore/HybridNativeURLSearchParamsSpec.hpp>
#include <ada.h>

namespace margelo::nitro::core {

class HybridNativeURLSearchParams final : public HybridNativeURLSearchParamsSpec {
public:
  explicit HybridNativeURLSearchParams(const std::string& query) { reset(query); }
  double getSize() override { return _params.size(); }
  void reset(const std::string& query) override;
  void append(const std::string& name, const std::string& value) override { _params.append(name, value); }
  void remove(const std::string& name, const std::optional<std::string>& value) override {
    if (value) _params.remove(name, *value);
    else _params.remove(name);
  }
  std::optional<std::string> get(const std::string& name) override {
    auto value = _params.get(name);
    if (!value) return std::nullopt;
    return std::string(*value);
  }
  std::vector<std::string> getAll(const std::string& name) override { return _params.get_all(name); }
  bool has(const std::string& name, const std::optional<std::string>& value) override {
    return value ? _params.has(name, *value) : _params.has(name);
  }
  void set(const std::string& name, const std::string& value) override { _params.set(name, value); }
  void sort() override { _params.sort(); }
  std::string serialize() override { return _params.to_string(); }
  std::tuple<std::string, std::string> entry(double index) override {
    if (!(index >= 0 && index < _params.size())) throw std::out_of_range("Invalid URLSearchParams index");
    return _params[static_cast<size_t>(index)];
  }

private:
  ada::url_search_params _params;
};

} // namespace margelo::nitro::core
