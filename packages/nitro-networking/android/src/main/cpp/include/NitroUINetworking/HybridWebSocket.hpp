#pragma once

#include <NitroUINetworking/HybridWebSocketSpec.hpp>
#include <memory>
#include <optional>
#include <string>
#include <vector>

namespace margelo::nitro::networking {
class WebSocketState;

class HybridWebSocket final : public HybridWebSocketSpec {
public:
  HybridWebSocket(const std::string &url,
                  const std::optional<std::vector<std::string>> &protocols);
  ~HybridWebSocket() override;

  Promise<void>
  send(const std::variant<ArrayBuffer, std::string> &data) override;
  std::string getSelectedProtocol() override;
  void close() override;
  void dispose() override;
  ListenerSubscription
  addOnOpenedListener(const Callback<void()> &listener) override;
  ListenerSubscription addOnMessageReceivedListener(
      const Callback<void(const std::variant<ArrayBuffer, std::string> &)>
          &listener) override;
  ListenerSubscription
  addOnClosedListener(const Callback<void()> &listener) override;
  ListenerSubscription addOnErrorListener(
      const Callback<void(const std::exception_ptr &)> &listener) override;

private:
  std::shared_ptr<WebSocketState> _state;
};
} // namespace margelo::nitro::networking
