#include "Core.hpp"
#include "NativeApi.hpp"
#include <iostream>

using namespace margelo::nitro::dev::debugger;

struct Socket : Transport {
  void sendText(std::string) override {}
  void sendBinary(std::vector<uint8_t>) override {}
  void close(uint16_t, const std::string&) override {}
};

int main() {
  Core core;
  core.setIdentity(Identity{.platform = "ios", .appId = "app", .stableId = "sim"});
  auto socket = std::make_shared<Socket>();
  auto connection = core.transportOpened(socket, "test");
  auto sink = makeBlobSink(core);
  NativeApi api(core, sink);
  uint64_t waiting = 0;
  int initial = -1;
  api.registerDomain("Cache", [&](const std::string&, const std::string&, uint64_t reply) {
    waiting = reply;
    std::vector<uint8_t> bytes(1024 * 1024);
    initial = api.addBlob(reply, std::move(bytes));
  });
  core.transportText(connection, R"({"id":1,"method":"Cache.save"})");
  core.routingThread().waitIdle();
  core.transportClosed(connection);
  core.routingThread().waitIdle();
  int disconnected = api.addBlob(waiting, {2});
  api.fail(waiting, "close");
  int finished = api.addBlob(waiting, {});
  std::cout << "Blob indices before disconnect, after disconnect, after failure (expected 0 -1 -1): "
            << initial << " " << disconnected << " " << finished << "\n";
  return initial != 0 || disconnected != -1 || finished != -1;
}
