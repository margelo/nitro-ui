#include "WebSocketState.hpp"
#include <NitroUINetworking/HybridWebSocket.hpp>
#include <NitroUINetworking/WebSocketRuntime.hpp>

#include <algorithm>
#include <stdexcept>
#include <string_view>
#include <unordered_set>

namespace margelo::nitro::networking {
namespace {
// Checks subprotocols the way `new WebSocket(url, protocols)` does on the web:
// each must be a non-empty RFC 7230 token and appear once.
std::vector<std::string>
validateProtocols(const std::optional<std::vector<std::string>> &protocols) {
  if (!protocols.has_value())
    return {};
  constexpr std::string_view tokenSymbols = "!#$%&'*+-.^_`|~";
  const auto isTokenChar = [tokenSymbols](unsigned char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'z') ||
           (c >= 'A' && c <= 'Z') ||
           tokenSymbols.find(static_cast<char>(c)) != std::string_view::npos;
  };
  std::unordered_set<std::string> seen;
  for (const auto &value : *protocols) {
    if (value.empty() ||
        !std::all_of(value.begin(), value.end(), isTokenChar))
      throw std::invalid_argument("Invalid WebSocket subprotocol: \"" + value +
                                  "\". Expected a non-empty HTTP token.");
    if (!seen.insert(value).second)
      throw std::invalid_argument("Duplicate WebSocket subprotocol: \"" +
                                  value + "\".");
  }
  return *protocols;
}
} // namespace

HybridWebSocket::HybridWebSocket(
    const std::string &url,
    const std::optional<std::vector<std::string>> &protocols) {
  nitrofetchwebsockets::WebSocketConnection::validateUrl(url);
  auto validProtocols = validateProtocols(protocols);
  auto dispatcher = WebSocketRuntime::dispatcher();
  _state = std::make_shared<WebSocketState>(dispatcher);
  WebSocketRuntime::track(_state);
  _state->connect(url, validProtocols);
}

HybridWebSocket::~HybridWebSocket() {
  // Hermes may collect on a GC thread. Release JS callbacks on their owner,
  // without blocking that thread against an in-progress collection.
  auto state = std::move(_state);
  auto owner = state->dispatcher.lock();
  if (owner != nullptr) {
    if (owner->isOnDispatcher())
      state->shutdown(false);
    else
      owner->runAsync([state] { state->shutdown(false); });
  } else {
    state->connection->close(1000, "");
  }
}

Promise<void> HybridWebSocket::send(const WebSocketMessage &message) {
  return _state->send(message);
}

void HybridWebSocket::dispose() { close(); }

std::string HybridWebSocket::getSelectedProtocol() {
  return _state->selectedProtocol;
}

void HybridWebSocket::close() { _state->shutdown(true); }

ListenerSubscription
HybridWebSocket::addOnOpenedListener(const Callback<void()> &listener) {
  auto state = _state;
  if (state->opened && !state->closed)
    WebSocketState::invoke(listener);
  return state->subscribe(&WebSocketState::openedListeners, listener);
}

ListenerSubscription
HybridWebSocket::addOnClosedListener(const Callback<void()> &listener) {
  auto state = _state;
  if (state->closed)
    WebSocketState::invoke(listener);
  return state->subscribe(&WebSocketState::closedListeners, listener);
}

ListenerSubscription HybridWebSocket::addOnErrorListener(
    const Callback<void(const std::exception_ptr &)> &listener) {
  auto state = _state;
  if (state->terminalError != nullptr)
    WebSocketState::invoke(listener, state->terminalError);
  return state->subscribe(&WebSocketState::errorListeners, listener);
}

ListenerSubscription HybridWebSocket::addOnMessageReceivedListener(
    const Callback<void(const WebSocketMessage &)> &listener) {
  auto state = _state;
  auto subscription =
      state->subscribe(&WebSocketState::messageListeners, listener);
  state->observedMessages = true;
  auto messages = std::move(state->buffered);
  state->buffered.clear();
  state->bufferedSize = 0;
  for (const auto &message : messages) {
    if (state->closed)
      break;
    WebSocketState::invoke(listener, message);
  }
  return subscription;
}
} // namespace margelo::nitro::networking
