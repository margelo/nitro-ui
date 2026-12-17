#include <NitroOTA/OTASha256.hpp>

namespace margelo::nitro::ota {

void Sha256::update(const std::uint8_t* data, std::size_t length) {
  _context.update({data, length});
}

std::array<std::uint8_t, 32> Sha256::finalize() {
  return _context.digest();
}

std::array<std::uint8_t, 32> Sha256::digest(const std::uint8_t* data, std::size_t length) {
  Sha256 hasher;
  hasher.update(data, length);
  return hasher.finalize();
}

std::string Sha256::toHex(const std::array<std::uint8_t, 32>& bytes) {
  static constexpr char kHex[] = "0123456789abcdef";
  std::string out(64, '0');
  for (std::size_t i = 0; i < 32; ++i) {
    out[i * 2] = kHex[(bytes[i] >> 4) & 0x0f];
    out[i * 2 + 1] = kHex[bytes[i] & 0x0f];
  }
  return out;
}

std::string Sha256::hex(const std::uint8_t* data, std::size_t length) {
  return toHex(digest(data, length));
}

std::string Sha256::hex(std::string_view text) {
  return hex(reinterpret_cast<const std::uint8_t*>(text.data()), text.size());
}

} // namespace margelo::nitro::ota
