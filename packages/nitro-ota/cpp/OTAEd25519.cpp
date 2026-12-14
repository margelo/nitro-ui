#include <NitroOTA/OTAEd25519.hpp>
#include <NitroOTA/OTASha256.hpp>
#include <array>
#include <cstring>

namespace margelo::nitro::ota {

namespace {

using gf = std::int64_t[16];

constexpr gf kGf0 = {0};
constexpr gf kGf1 = {1};
constexpr gf kD = {
    0x78a3, 0x1359, 0x4dca, 0x75eb, 0xd8ab, 0x4141, 0x0a4d, 0x0070,
    0xe898, 0x7779, 0x4079, 0x8cc7, 0xfe73, 0x2b6f, 0x6cee, 0x5203,
};
constexpr gf kD2 = {
    0xf159, 0x26b2, 0x9b94, 0xebd6, 0xb156, 0x8283, 0x149a, 0x00e0,
    0xd130, 0xeef3, 0x80f2, 0x198e, 0xfce7, 0x56df, 0xd9dc, 0x2406,
};
constexpr gf kX = {
    0xd51a, 0x8f25, 0x2d60, 0xc956, 0xa7b2, 0x9525, 0xc760, 0x692c,
    0xdc5c, 0xfdd6, 0xe231, 0xc0a4, 0x53fe, 0xcd6e, 0x36d3, 0x2169,
};
constexpr gf kY = {
    0x6658, 0x6666, 0x6666, 0x6666, 0x6666, 0x6666, 0x6666, 0x6666,
    0x6666, 0x6666, 0x6666, 0x6666, 0x6666, 0x6666, 0x6666, 0x6666,
};
constexpr gf kI = {
    0xa0b0, 0x4a0e, 0x1b27, 0xc4ee, 0xe478, 0xad2f, 0x1806, 0x2f43,
    0xd7a7, 0x3dfb, 0x0099, 0x2b4d, 0xdf0b, 0x4fc1, 0x2480, 0x2b83,
};

constexpr std::uint8_t kL[32] = {
    0xed, 0xd3, 0xf5, 0x5c, 0x1a, 0x63, 0x12, 0x58, 0xd6, 0x9c, 0xf7, 0xa2, 0xde, 0xf9, 0xde, 0x14,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10,
};

void set25519(gf r, const gf a) {
  for (int i = 0; i < 16; ++i) r[i] = a[i];
}

void car25519(gf o) {
  for (int i = 0; i < 16; ++i) {
    o[i] += (1LL << 16);
    const std::int64_t c = o[i] >> 16;
    o[(i + 1) * (i < 15)] += c - 1 + 37 * (c - 1) * (i == 15);
    o[i] -= c << 16;
  }
}

void sel25519(gf p, gf q, int b) {
  const std::int64_t c = ~(static_cast<std::int64_t>(b) - 1);
  for (int i = 0; i < 16; ++i) {
    const std::int64_t t = c & (p[i] ^ q[i]);
    p[i] ^= t;
    q[i] ^= t;
  }
}

void pack25519(std::uint8_t o[32], const gf n) {
  gf m, t;
  for (int i = 0; i < 16; ++i) t[i] = n[i];
  car25519(t);
  car25519(t);
  car25519(t);
  for (int j = 0; j < 2; ++j) {
    m[0] = t[0] - 0xffed;
    for (int i = 1; i < 15; ++i) {
      m[i] = t[i] - 0xffff - ((m[i - 1] >> 16) & 1);
      m[i - 1] &= 0xffff;
    }
    m[15] = t[15] - 0x7fff - ((m[14] >> 16) & 1);
    const int b = static_cast<int>((m[15] >> 16) & 1);
    m[14] &= 0xffff;
    sel25519(t, m, 1 - b);
  }
  for (int i = 0; i < 16; ++i) {
    o[2 * i] = static_cast<std::uint8_t>(t[i] & 0xff);
    o[2 * i + 1] = static_cast<std::uint8_t>((t[i] >> 8) & 0xff);
  }
}

int neq25519(const gf a, const gf b) {
  std::uint8_t c[32], d[32];
  pack25519(c, a);
  pack25519(d, b);
  std::uint32_t diff = 0;
  for (int i = 0; i < 32; ++i) diff |= static_cast<std::uint32_t>(c[i] ^ d[i]);
  return diff != 0 ? 1 : 0;
}

std::uint8_t par25519(const gf a) {
  std::uint8_t d[32];
  pack25519(d, a);
  return static_cast<std::uint8_t>(d[0] & 1);
}

void unpack25519(gf o, const std::uint8_t n[32]) {
  for (int i = 0; i < 16; ++i) {
    o[i] = static_cast<std::int64_t>(n[2 * i]) + (static_cast<std::int64_t>(n[2 * i + 1]) << 8);
  }
  o[15] &= 0x7fff;
}

void A(gf o, const gf a, const gf b) {
  for (int i = 0; i < 16; ++i) o[i] = a[i] + b[i];
}

void Z(gf o, const gf a, const gf b) {
  for (int i = 0; i < 16; ++i) o[i] = a[i] - b[i];
}

void M(gf o, const gf a, const gf b) {
  std::int64_t t[31] = {0};
  for (int i = 0; i < 16; ++i) {
    for (int j = 0; j < 16; ++j) t[i + j] += a[i] * b[j];
  }
  for (int i = 0; i < 15; ++i) t[i] += 38 * t[i + 16];
  for (int i = 0; i < 16; ++i) o[i] = t[i];
  car25519(o);
  car25519(o);
}

void S(gf o, const gf a) {
  M(o, a, a);
}

void inv25519(gf o, const gf i) {
  gf c;
  for (int a = 0; a < 16; ++a) c[a] = i[a];
  for (int a = 253; a >= 0; --a) {
    S(c, c);
    if (a != 2 && a != 4) M(c, c, i);
  }
  for (int a = 0; a < 16; ++a) o[a] = c[a];
}

void pow2523(gf o, const gf i) {
  gf c;
  for (int a = 0; a < 16; ++a) c[a] = i[a];
  for (int a = 250; a >= 0; --a) {
    S(c, c);
    if (a != 1) M(c, c, i);
  }
  for (int a = 0; a < 16; ++a) o[a] = c[a];
}

void add(gf p[4], gf q[4]) {
  gf a, b, c, d, t, e, f, g, h;
  Z(a, p[1], p[0]);
  Z(t, q[1], q[0]);
  M(a, a, t);
  A(b, p[0], p[1]);
  A(t, q[0], q[1]);
  M(b, b, t);
  M(c, p[3], q[3]);
  M(c, c, kD2);
  M(d, p[2], q[2]);
  A(d, d, d);
  Z(e, b, a);
  Z(f, d, c);
  A(g, d, c);
  A(h, b, a);

  M(p[0], e, f);
  M(p[1], h, g);
  M(p[2], g, f);
  M(p[3], e, h);
}

void cswap(gf p[4], gf q[4], std::uint8_t b) {
  for (int i = 0; i < 4; ++i) sel25519(p[i], q[i], b);
}

void pack(std::uint8_t r[32], gf p[4]) {
  gf tx, ty, zi;
  inv25519(zi, p[2]);
  M(tx, p[0], zi);
  M(ty, p[1], zi);
  pack25519(r, ty);
  r[31] ^= static_cast<std::uint8_t>(par25519(tx) << 7);
}

void scalarmult(gf p[4], gf q[4], const std::uint8_t s[32]) {
  set25519(p[0], kGf0);
  set25519(p[1], kGf1);
  set25519(p[2], kGf1);
  set25519(p[3], kGf0);
  for (int i = 255; i >= 0; --i) {
    const std::uint8_t b = static_cast<std::uint8_t>((s[i / 8] >> (i & 7)) & 1);
    cswap(p, q, b);
    add(q, p);
    add(p, p);
    cswap(p, q, b);
  }
}

void scalarbase(gf p[4], const std::uint8_t s[32]) {
  gf q[4];
  set25519(q[0], kX);
  set25519(q[1], kY);
  set25519(q[2], kGf1);
  M(q[3], kX, kY);
  scalarmult(p, q, s);
}

bool isCanonicalFieldY(const std::uint8_t p[32]) {
  // Verify y < 2^255 - 19 (RFC 8032 Section 5.1.3).
  // p[31] & 0x7f is the MSB byte; 2^255 - 19 in little-endian is:
  // byte 0 = 0xed, bytes 1..30 = 0xff, byte 31 = 0x7f.
  const std::uint8_t top = static_cast<std::uint8_t>(p[31] & 0x7fu);
  if (top < 0x7fu) return true;
  for (int i = 30; i >= 1; --i) {
    if (p[i] < 0xffu) return true;
  }
  return p[0] < 0xedu;
}

bool isZeroField(const gf x) {
  std::uint8_t bytes[32];
  pack25519(bytes, x);
  std::uint8_t acc = 0;
  for (int i = 0; i < 32; ++i) acc |= bytes[i];
  return acc == 0;
}

bool isIdentityPoint(const gf p[4]) {
  // Extended point (X, Y, Z, T) is identity iff X == 0 and Y == Z.
  return isZeroField(p[0]) && neq25519(p[1], p[2]) == 0;
}

bool isSmallOrderPoint(const gf p[4]) {
  // Check [8]P == identity (order divides 8: orders 1, 2, 4, 8).
  gf acc[4];
  for (int i = 0; i < 4; ++i) set25519(acc[i], p[i]);
  add(acc, acc);
  add(acc, acc);
  add(acc, acc);
  return isIdentityPoint(acc);
}

bool unpackneg(gf r[4], const std::uint8_t p[32]) {
  if (!isCanonicalFieldY(p)) return false;
  gf t, chk, num, den, den2, den4, den6;
  set25519(r[2], kGf1);
  unpack25519(r[1], p);
  S(num, r[1]);
  M(den, num, kD);
  Z(num, num, r[2]);
  A(den, r[2], den);

  S(den2, den);
  S(den4, den2);
  M(den6, den4, den2);
  M(t, den6, num);
  M(t, t, den);

  pow2523(t, t);
  M(t, t, num);
  M(t, t, den);
  M(t, t, den);
  M(r[0], t, den);

  S(chk, r[0]);
  M(chk, chk, den);
  if (neq25519(chk, num)) M(r[0], r[0], kI);

  S(chk, r[0]);
  M(chk, chk, den);
  if (neq25519(chk, num)) return false;

  const std::uint8_t signBit = static_cast<std::uint8_t>(p[31] >> 7);
  if (isZeroField(r[0]) && signBit == 1) return false;
  if (par25519(r[0]) == signBit) Z(r[0], kGf0, r[0]);
  M(r[3], r[0], r[1]);
  return true;
}

void modL(std::uint8_t r[32], std::int64_t x[64]) {
  for (int i = 63; i >= 32; --i) {
    std::int64_t carry = 0;
    for (int j = i - 32; j < i - 12; ++j) {
      x[j] += carry - 16 * x[i] * kL[j - (i - 32)];
      carry = (x[j] + 128) >> 8;
      x[j] -= carry << 8;
    }
    x[i - 12] += carry;
    x[i] = 0;
  }
  std::int64_t carry = 0;
  for (int j = 0; j < 32; ++j) {
    x[j] += carry - (x[31] >> 4) * kL[j];
    carry = x[j] >> 8;
    x[j] &= 255;
  }
  for (int j = 0; j < 32; ++j) x[j] -= carry * kL[j];
  for (int i = 0; i < 32; ++i) {
    x[i + 1] += x[i] >> 8;
    r[i] = static_cast<std::uint8_t>(x[i] & 255);
  }
}

void reduce(std::uint8_t r[64]) {
  std::int64_t x[64];
  for (int i = 0; i < 64; ++i) x[i] = static_cast<std::int64_t>(r[i]);
  for (int i = 0; i < 64; ++i) r[i] = 0;
  modL(r, x);
}

bool isCanonicalScalar(const std::uint8_t s[32]) {
  // Reject non-canonical s >= L to prevent signature malleability (RFC 8032 Section 5.1.7).
  for (int i = 31; i >= 0; --i) {
    if (s[i] < kL[i]) return true;
    if (s[i] > kL[i]) return false;
  }
  return false;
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
  if (!isCanonicalScalar(signature + 32)) {
    return false;
  }
  gf p[4], q[4];
  if (!unpackneg(q, publicKey) || isSmallOrderPoint(q)) {
    return false;
  }

  Sha512 hasher;
  hasher.update(signature, 32);
  hasher.update(publicKey, 32);
  if (messageLength > 0 && message != nullptr) {
    hasher.update(message, messageLength);
  }
  std::array<std::uint8_t, 64> h = hasher.finalize();
  reduce(h.data());

  scalarmult(p, q, h.data());
  scalarbase(q, signature + 32);
  add(p, q);

  std::uint8_t reconstructedR[32];
  pack(reconstructedR, p);

  std::uint32_t diff = 0;
  for (int i = 0; i < 32; ++i) {
    diff |= static_cast<std::uint32_t>(reconstructedR[i] ^ signature[i]);
  }
  return diff == 0;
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
