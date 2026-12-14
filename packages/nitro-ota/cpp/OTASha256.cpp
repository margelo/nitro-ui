#include <NitroOTA/OTASha256.hpp>
#include <algorithm>
#include <cstring>

namespace margelo::nitro::ota {

namespace {

constexpr std::uint32_t rotr32(std::uint32_t x, unsigned n) noexcept {
  return (x >> n) | (x << (32 - n));
}

constexpr std::uint64_t rotr64(std::uint64_t x, unsigned n) noexcept {
  return (x >> n) | (x << (64 - n));
}

constexpr std::array<std::uint32_t, 64> kSha256K = {
    0x428a2f98u, 0x71374491u, 0xb5c0fbcfu, 0xe9b5dba5u, 0x3956c25bu, 0x59f111f1u, 0x923f82a4u, 0xab1c5ed5u,
    0xd807aa98u, 0x12835b01u, 0x243185beu, 0x550c7dc3u, 0x72be5d74u, 0x80deb1feu, 0x9bdc06a7u, 0xc19bf174u,
    0xe49b69c1u, 0xefbe4786u, 0x0fc19dc6u, 0x240ca1ccu, 0x2de92c6fu, 0x4a7484aau, 0x5cb0a9dcu, 0x76f988dau,
    0x983e5152u, 0xa831c66du, 0xb00327c8u, 0xbf597fc7u, 0xc6e00bf3u, 0xd5a79147u, 0x06ca6351u, 0x14292967u,
    0x27b70a85u, 0x2e1b2138u, 0x4d2c6dfcu, 0x53380d13u, 0x650a7354u, 0x766a0abbu, 0x81c2c92eu, 0x92722c85u,
    0xa2bfe8a1u, 0xa81a664bu, 0xc24b8b70u, 0xc76c51a3u, 0xd192e819u, 0xd6990624u, 0xf40e3585u, 0x106aa070u,
    0x19a4c116u, 0x1e376c08u, 0x2748774cu, 0x34b0bcb5u, 0x391c0cb3u, 0x4ed8aa4au, 0x5b9cca4fu, 0x682e6ff3u,
    0x748f82eeu, 0x78a5636fu, 0x84c87814u, 0x8cc70208u, 0x90befffau, 0xa4506cebu, 0xbef9a3f7u, 0xc67178f2u,
};

constexpr std::array<std::uint64_t, 80> kSha512K = {
    0x428a2f98d728ae22ULL, 0x7137449123ef65cdULL, 0xb5c0fbcfec4d3b2fULL, 0xe9b5dba58189dbbcULL,
    0x3956c25bf348b538ULL, 0x59f111f1b605d019ULL, 0x923f82a4af194f9bULL, 0xab1c5ed5da6d8118ULL,
    0xd807aa98a3030242ULL, 0x12835b0145706fbeULL, 0x243185be4ee4b28cULL, 0x550c7dc3d5ffb4e2ULL,
    0x72be5d74f27b896fULL, 0x80deb1fe3b1696b1ULL, 0x9bdc06a725c71235ULL, 0xc19bf174cf692694ULL,
    0xe49b69c19ef14ad2ULL, 0xefbe4786384f25e3ULL, 0x0fc19dc68b8cd5b5ULL, 0x240ca1cc77ac9c65ULL,
    0x2de92c6f592b0275ULL, 0x4a7484aa6ea6e483ULL, 0x5cb0a9dcbd41fbd4ULL, 0x76f988da831153b5ULL,
    0x983e5152ee66dfabULL, 0xa831c66d2db43210ULL, 0xb00327c898fb213fULL, 0xbf597fc7beef0ee4ULL,
    0xc6e00bf33da88fc2ULL, 0xd5a79147930aa725ULL, 0x06ca6351e003826fULL, 0x142929670a0e6e70ULL,
    0x27b70a8546d22ffcULL, 0x2e1b21385c26c926ULL, 0x4d2c6dfc5ac42aedULL, 0x53380d139d95b3dfULL,
    0x650a73548baf63deULL, 0x766a0abb3c77b2a8ULL, 0x81c2c92e47edaee6ULL, 0x92722c851482353bULL,
    0xa2bfe8a14cf10364ULL, 0xa81a664bbc423001ULL, 0xc24b8b70d0f89791ULL, 0xc76c51a30654be30ULL,
    0xd192e819d6ef5218ULL, 0xd69906245565a910ULL, 0xf40e35855771202aULL, 0x106aa07032bbd1b8ULL,
    0x19a4c116b8d2d0c8ULL, 0x1e376c085141ab53ULL, 0x2748774cdf8eeb99ULL, 0x34b0bcb5e19b48a8ULL,
    0x391c0cb3c5c95a63ULL, 0x4ed8aa4ae3418acbULL, 0x5b9cca4f7763e373ULL, 0x682e6ff3d6b2b8a3ULL,
    0x748f82ee5defb2fcULL, 0x78a5636f43172f60ULL, 0x84c87814a1f0ab72ULL, 0x8cc702081a6439ecULL,
    0x90befffa23631e28ULL, 0xa4506cebde82bde9ULL, 0xbef9a3f7b2c67915ULL, 0xc67178f2e372532bULL,
    0xca273eceea26619cULL, 0xd186b8c721c0c207ULL, 0xeada7dd6cde0eb1eULL, 0xf57d4f7fee6ed178ULL,
    0x06f067aa72176fbaULL, 0x0a637dc5a2c898a6ULL, 0x113f9804bef90daeULL, 0x1b710b35131c471bULL,
    0x28db77f523047d84ULL, 0x32caab7b40c72493ULL, 0x3c9ebe0a15c9bebcULL, 0x431d67c49c100d4cULL,
    0x4cc5d4becb3e42b6ULL, 0x597f299cfc657e2aULL, 0x5fcb6fab3ad6faecULL, 0x6c44198c4a475817ULL,
};

} // namespace

Sha256::Sha256()
    : _state{0x6a09e667u, 0xbb67ae85u, 0x3c6ef372u, 0xa54ff53au,
             0x510e527fu, 0x9b05688cu, 0x1f83d9abu, 0x5be0cd19u},
      _buffer{} {}

void Sha256::transform(const std::uint8_t block[64]) {
  std::uint32_t w[64];
  for (std::size_t i = 0; i < 16; ++i) {
    w[i] = (static_cast<std::uint32_t>(block[i * 4]) << 24) |
           (static_cast<std::uint32_t>(block[i * 4 + 1]) << 16) |
           (static_cast<std::uint32_t>(block[i * 4 + 2]) << 8) |
           static_cast<std::uint32_t>(block[i * 4 + 3]);
  }
  for (std::size_t i = 16; i < 64; ++i) {
    const std::uint32_t s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >> 3);
    const std::uint32_t s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >> 10);
    w[i] = w[i - 16] + s0 + w[i - 7] + s1;
  }

  std::uint32_t a = _state[0];
  std::uint32_t b = _state[1];
  std::uint32_t c = _state[2];
  std::uint32_t d = _state[3];
  std::uint32_t e = _state[4];
  std::uint32_t f = _state[5];
  std::uint32_t g = _state[6];
  std::uint32_t h = _state[7];

  for (std::size_t i = 0; i < 64; ++i) {
    const std::uint32_t S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
    const std::uint32_t ch = (e & f) ^ ((~e) & g);
    const std::uint32_t temp1 = h + S1 + ch + kSha256K[i] + w[i];
    const std::uint32_t S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
    const std::uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
    const std::uint32_t temp2 = S0 + maj;

    h = g;
    g = f;
    f = e;
    e = d + temp1;
    d = c;
    c = b;
    b = a;
    a = temp1 + temp2;
  }

  _state[0] += a;
  _state[1] += b;
  _state[2] += c;
  _state[3] += d;
  _state[4] += e;
  _state[5] += f;
  _state[6] += g;
  _state[7] += h;
}

void Sha256::update(const std::uint8_t* data, std::size_t length) {
  _totalBits += static_cast<std::uint64_t>(length) * 8;
  std::size_t offset = 0;
  if (_bufferLength > 0) {
    const std::size_t take = std::min(length, 64 - _bufferLength);
    std::memcpy(_buffer.data() + _bufferLength, data, take);
    _bufferLength += take;
    offset += take;
    if (_bufferLength == 64) {
      transform(_buffer.data());
      _bufferLength = 0;
    }
  }
  while (offset + 64 <= length) {
    transform(data + offset);
    offset += 64;
  }
  if (offset < length) {
    _bufferLength = length - offset;
    std::memcpy(_buffer.data(), data + offset, _bufferLength);
  }
}

void Sha256::update(std::string_view text) {
  update(reinterpret_cast<const std::uint8_t*>(text.data()), text.size());
}

std::array<std::uint8_t, 32> Sha256::finalize() {
  _buffer[_bufferLength++] = 0x80;
  if (_bufferLength > 56) {
    std::memset(_buffer.data() + _bufferLength, 0, 64 - _bufferLength);
    transform(_buffer.data());
    _bufferLength = 0;
  }
  std::memset(_buffer.data() + _bufferLength, 0, 56 - _bufferLength);
  for (int i = 0; i < 8; ++i) {
    _buffer[56 + i] = static_cast<std::uint8_t>((_totalBits >> (56 - i * 8)) & 0xffu);
  }
  transform(_buffer.data());

  std::array<std::uint8_t, 32> out;
  for (std::size_t i = 0; i < 8; ++i) {
    out[i * 4] = static_cast<std::uint8_t>((_state[i] >> 24) & 0xffu);
    out[i * 4 + 1] = static_cast<std::uint8_t>((_state[i] >> 16) & 0xffu);
    out[i * 4 + 2] = static_cast<std::uint8_t>((_state[i] >> 8) & 0xffu);
    out[i * 4 + 3] = static_cast<std::uint8_t>(_state[i] & 0xffu);
  }
  return out;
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

Sha512::Sha512()
    : _state{0x6a09e667f3bcc908ULL, 0xbb67ae8584caa73bULL, 0x3c6ef372fe94f82bULL, 0xa54ff53a5f1d36f1ULL,
             0x510e527fade682d1ULL, 0x9b05688c2b3e6c1fULL, 0x1f83d9abfb41bd6bULL, 0x5be0cd19137e2179ULL},
      _buffer{} {}

void Sha512::transform(const std::uint8_t block[128]) {
  std::uint64_t w[80];
  for (std::size_t i = 0; i < 16; ++i) {
    w[i] = (static_cast<std::uint64_t>(block[i * 8]) << 56) |
           (static_cast<std::uint64_t>(block[i * 8 + 1]) << 48) |
           (static_cast<std::uint64_t>(block[i * 8 + 2]) << 40) |
           (static_cast<std::uint64_t>(block[i * 8 + 3]) << 32) |
           (static_cast<std::uint64_t>(block[i * 8 + 4]) << 24) |
           (static_cast<std::uint64_t>(block[i * 8 + 5]) << 16) |
           (static_cast<std::uint64_t>(block[i * 8 + 6]) << 8) |
           static_cast<std::uint64_t>(block[i * 8 + 7]);
  }
  for (std::size_t i = 16; i < 80; ++i) {
    const std::uint64_t s0 = rotr64(w[i - 15], 1) ^ rotr64(w[i - 15], 8) ^ (w[i - 15] >> 7);
    const std::uint64_t s1 = rotr64(w[i - 2], 19) ^ rotr64(w[i - 2], 61) ^ (w[i - 2] >> 6);
    w[i] = w[i - 16] + s0 + w[i - 7] + s1;
  }

  std::uint64_t a = _state[0];
  std::uint64_t b = _state[1];
  std::uint64_t c = _state[2];
  std::uint64_t d = _state[3];
  std::uint64_t e = _state[4];
  std::uint64_t f = _state[5];
  std::uint64_t g = _state[6];
  std::uint64_t h = _state[7];

  for (std::size_t i = 0; i < 80; ++i) {
    const std::uint64_t S1 = rotr64(e, 14) ^ rotr64(e, 18) ^ rotr64(e, 41);
    const std::uint64_t ch = (e & f) ^ ((~e) & g);
    const std::uint64_t temp1 = h + S1 + ch + kSha512K[i] + w[i];
    const std::uint64_t S0 = rotr64(a, 28) ^ rotr64(a, 34) ^ rotr64(a, 39);
    const std::uint64_t maj = (a & b) ^ (a & c) ^ (b & c);
    const std::uint64_t temp2 = S0 + maj;

    h = g;
    g = f;
    f = e;
    e = d + temp1;
    d = c;
    c = b;
    b = a;
    a = temp1 + temp2;
  }

  _state[0] += a;
  _state[1] += b;
  _state[2] += c;
  _state[3] += d;
  _state[4] += e;
  _state[5] += f;
  _state[6] += g;
  _state[7] += h;
}

void Sha512::update(const std::uint8_t* data, std::size_t length) {
  const std::uint64_t prev = _totalBytesLow;
  _totalBytesLow += static_cast<std::uint64_t>(length);
  if (_totalBytesLow < prev) _totalBytesHigh += 1;

  std::size_t offset = 0;
  if (_bufferLength > 0) {
    const std::size_t take = std::min(length, 128 - _bufferLength);
    std::memcpy(_buffer.data() + _bufferLength, data, take);
    _bufferLength += take;
    offset += take;
    if (_bufferLength == 128) {
      transform(_buffer.data());
      _bufferLength = 0;
    }
  }
  while (offset + 128 <= length) {
    transform(data + offset);
    offset += 128;
  }
  if (offset < length) {
    _bufferLength = length - offset;
    std::memcpy(_buffer.data(), data + offset, _bufferLength);
  }
}

std::array<std::uint8_t, 64> Sha512::finalize() {
  const std::uint64_t bitsLow = _totalBytesLow << 3;
  const std::uint64_t bitsHigh = (_totalBytesHigh << 3) | (_totalBytesLow >> 61);

  _buffer[_bufferLength++] = 0x80;
  if (_bufferLength > 112) {
    std::memset(_buffer.data() + _bufferLength, 0, 128 - _bufferLength);
    transform(_buffer.data());
    _bufferLength = 0;
  }
  std::memset(_buffer.data() + _bufferLength, 0, 112 - _bufferLength);
  for (int i = 0; i < 8; ++i) {
    _buffer[112 + i] = static_cast<std::uint8_t>((bitsHigh >> (56 - i * 8)) & 0xffu);
    _buffer[120 + i] = static_cast<std::uint8_t>((bitsLow >> (56 - i * 8)) & 0xffu);
  }
  transform(_buffer.data());

  std::array<std::uint8_t, 64> out;
  for (std::size_t i = 0; i < 8; ++i) {
    out[i * 8] = static_cast<std::uint8_t>((_state[i] >> 56) & 0xffu);
    out[i * 8 + 1] = static_cast<std::uint8_t>((_state[i] >> 48) & 0xffu);
    out[i * 8 + 2] = static_cast<std::uint8_t>((_state[i] >> 40) & 0xffu);
    out[i * 8 + 3] = static_cast<std::uint8_t>((_state[i] >> 32) & 0xffu);
    out[i * 8 + 4] = static_cast<std::uint8_t>((_state[i] >> 24) & 0xffu);
    out[i * 8 + 5] = static_cast<std::uint8_t>((_state[i] >> 16) & 0xffu);
    out[i * 8 + 6] = static_cast<std::uint8_t>((_state[i] >> 8) & 0xffu);
    out[i * 8 + 7] = static_cast<std::uint8_t>(_state[i] & 0xffu);
  }
  return out;
}

} // namespace margelo::nitro::ota
