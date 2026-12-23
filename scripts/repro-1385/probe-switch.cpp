#include "Core.hpp"
#include <iostream>

using namespace margelo::nitro::dev::debugger;

struct Socket : Transport {
  explicit Socket(std::string label) : name(std::move(label)) {}
  std::string name;
  void sendText(std::string text) override {
    if (text.find("Device.hello") == std::string::npos)
      std::cout << name << " received " << text << "\n";
  }
  void sendBinary(std::vector<uint8_t>) override {}
  void close(uint16_t, const std::string&) override {}
};

int main() {
  Core core;
  core.setIdentity(Identity{.platform = "ios", .appId = "app", .stableId = "sim"});
  auto a = std::make_shared<Socket>("A");
  auto serverA = core.transportOpened(a, "A");
  auto running = core.runtimeCreated();
  int calls = 0;
  core.registerJsDomain(running, "Cart", 1, [&](const Request&, Responder respond) {
    ++calls;
    auto reply = Result::success(R"("result from runtime A")");
    respond(std::move(reply));
  });
  core.transportText(serverA, R"({"id":1,"method":"Cart.list"})");
  core.routingThread().waitIdle();
  core.transportClosed(serverA);

  // DevSession starts the new socket before the new client bundle has loaded.
  auto b = std::make_shared<Socket>("B");
  auto serverB = core.transportOpened(b, "B");
  core.transportText(serverB, R"({"id":2,"method":"Cart.list"})");
  core.routingThread().waitIdle();
  core.runtimeDestroyed(running);
  core.transportClosed(serverB);
  std::cout << "Calls into runtime A (expected 1): " << calls << "\n";
  return calls != 1;
}
