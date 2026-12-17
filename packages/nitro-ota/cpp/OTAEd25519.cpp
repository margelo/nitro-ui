#include <NitroOTA/OTAEd25519.hpp>
#include <openssl/evp.h>
#include <algorithm>
#include <array>
#include <memory>

namespace margelo::nitro::ota {

namespace {

// EVP accepts raw Ed25519 keys without checking for small-order points.
// Compare the encoded y coordinate, ignoring the sign bit for x.
bool isInvalidKey(const std::uint8_t publicKey[32]) {
  std::array<std::uint8_t, 32> y;
  std::copy_n(publicKey, y.size(), y.begin());
  y.back() &= 0x7f;
  constexpr std::array<std::uint8_t, 32> zero{};
  constexpr std::array<std::uint8_t, 32> identity{1};
  constexpr std::array<std::uint8_t, 32> orderEightA{
      0x26, 0xe8, 0x95, 0x8f, 0xc2, 0xb2, 0x27, 0xb0, 0x45, 0xc3, 0xf4, 0x89, 0xf2, 0xef, 0x98, 0xf0,
      0xd5, 0xdf, 0xac, 0x05, 0xd3, 0xc6, 0x33, 0x39, 0xb1, 0x38, 0x02, 0x88, 0x6d, 0x53, 0xfc, 0x05};
  constexpr std::array<std::uint8_t, 32> orderEightB{
      0xc7, 0x17, 0x6a, 0x70, 0x3d, 0x4d, 0xd8, 0x4f, 0xba, 0x3c, 0x0b, 0x76, 0x0d, 0x10, 0x67, 0x0f,
      0x2a, 0x20, 0x53, 0xfa, 0x2c, 0x39, 0xcc, 0xc6, 0x4e, 0xc7, 0xfd, 0x77, 0x92, 0xac, 0x03, 0x7a};
  if (y == zero || y == identity || y == orderEightA || y == orderEightB) return true;
  // Reject y = -1 and non-canonical encodings >= 2^255 - 19.
  return y[0] >= 0xec && y.back() == 0x7f &&
         std::all_of(y.begin() + 1, y.end() - 1, [](auto byte) { return byte == 0xff; });
}

int base64Value(char c, bool& usedStandard, bool& usedUrlSafe) {
  if (c >= 'A' && c <= 'Z') return c - 'A';
  if (c >= 'a' && c <= 'z') return c - 'a' + 26;
  if (c >= '0' && c <= '9') return c - '0' + 52;
  if (c == '+') {
    usedStandard = true;
    return 62;
  }
  if (c == '/') {
    usedStandard = true;
    return 63;
  }
  if (c == '-') {
    usedUrlSafe = true;
    return 62;
  }
  if (c == '_') {
    usedUrlSafe = true;
    return 63;
  }
  return -1;
}

} // namespace

bool decodeBase64(std::string_view input, std::vector<std::uint8_t>& output) {
  output.clear();
  if (input.empty()) return true;

  std::size_t padCount = 0;
  std::size_t dataChars = 0;
  bool usedStandard = false;
  bool usedUrlSafe = false;
  std::uint32_t accumulator = 0;
  int bits = 0;

  for (char c : input) {
    if (c == '=') {
      padCount += 1;
      if (padCount > 2) return false;
      continue;
    }
    if (padCount > 0) return false;
    const int value = base64Value(c, usedStandard, usedUrlSafe);
    if (value < 0) return false;
    if (usedStandard && usedUrlSafe) return false;
    dataChars += 1;
    accumulator = (accumulator << 6) | static_cast<std::uint32_t>(value);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output.push_back(static_cast<std::uint8_t>((accumulator >> bits) & 0xffu));
    }
  }

  // RFC 4648: 1 trailing base64 character is always invalid.
  const std::size_t rem = dataChars % 4;
  if (rem == 1) return false;
  if (padCount > 0 && (dataChars + padCount) % 4 != 0) return false;
  // Trailing non-encoded bits must be zero (canonical base64).
  if (bits > 0) {
    const std::uint32_t mask = (1u << bits) - 1u;
    if ((accumulator & mask) != 0u) return false;
  }
  return true;
}

bool verifyEd25519Raw(
    const std::uint8_t publicKey[32],
    const std::uint8_t* message,
    std::size_t messageLength,
    const std::uint8_t signature[64]) {
  if (isInvalidKey(publicKey)) return false;
  using PublicKey = std::unique_ptr<EVP_PKEY, decltype(&EVP_PKEY_free)>;
  using Context = std::unique_ptr<EVP_MD_CTX, decltype(&EVP_MD_CTX_free)>;
  PublicKey key(EVP_PKEY_new_raw_public_key(EVP_PKEY_ED25519, nullptr, publicKey, 32), EVP_PKEY_free);
  Context context(EVP_MD_CTX_new(), EVP_MD_CTX_free);
  if (!key || !context) return false;
  if (EVP_DigestVerifyInit(context.get(), nullptr, nullptr, nullptr, key.get()) != 1) return false;
  return EVP_DigestVerify(context.get(), signature, 64, message, messageLength) == 1;
}

bool verifyEd25519Base64(
    std::string_view publicKeyBase64,
    std::string_view message,
    std::string_view signatureBase64) {
  std::vector<std::uint8_t> pubkey;
  std::vector<std::uint8_t> sig;
  if (!decodeBase64(publicKeyBase64, pubkey) || pubkey.size() != 32) {
    return false;
  }
  if (!decodeBase64(signatureBase64, sig) || sig.size() != 64) {
    return false;
  }
  return verifyEd25519Raw(
      pubkey.data(),
      reinterpret_cast<const std::uint8_t*>(message.data()),
      message.size(),
      sig.data());
}

} // namespace margelo::nitro::ota
