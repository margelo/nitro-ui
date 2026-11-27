#pragma once

#include <ReactNitroCore/HybridNativeURLSpec.hpp>
#include <ada.h>

namespace margelo::nitro::core {

class HybridNativeURL final : public HybridNativeURLSpec {
public:
  explicit HybridNativeURL(ada::url_aggregator url) : _url(std::move(url)) {}

  static std::optional<std::shared_ptr<HybridNativeURLSpec>> parse(const std::string& input, const std::optional<std::string>& base);
  static bool canParse(const std::string& input, const std::optional<std::string>& base);

  std::string getOrigin() override { return std::string(_url.get_origin()); }
  std::string getHref() override { return std::string(_url.get_href()); }
  std::string getProtocol() override { return std::string(_url.get_protocol()); }
  void setProtocol(const std::string& value) override { _url.set_protocol(value); }
  std::string getUsername() override { return std::string(_url.get_username()); }
  void setUsername(const std::string& value) override { _url.set_username(value); }
  std::string getPassword() override { return std::string(_url.get_password()); }
  void setPassword(const std::string& value) override { _url.set_password(value); }
  std::string getHost() override { return std::string(_url.get_host()); }
  void setHost(const std::string& value) override { _url.set_host(value); }
  std::string getHostname() override { return std::string(_url.get_hostname()); }
  void setHostname(const std::string& value) override { _url.set_hostname(value); }
  std::string getPort() override { return std::string(_url.get_port()); }
  void setPort(const std::string& value) override { _url.set_port(value); }
  std::string getPathname() override { return std::string(_url.get_pathname()); }
  void setPathname(const std::string& value) override { _url.set_pathname(value); }
  std::string getSearch() override { return std::string(_url.get_search()); }
  void setSearch(const std::string& value) override { _url.set_search(value); }
  std::string getHash() override { return std::string(_url.get_hash()); }
  void setHash(const std::string& value) override { _url.set_hash(value); }
  bool setHref(const std::string& value) override { return _url.set_href(value); }

private:
  ada::url_aggregator _url;
};

} // namespace margelo::nitro::core
