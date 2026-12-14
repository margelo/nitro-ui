#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>

namespace margelo::nitro::ota {

class Sha256 {
public:
  Sha256();
  void update(const std::uint8_t* data, std::size_t length);
  void update(std::string_view text);
  std::array<std::uint8_t, 32> finalize();

  static std::array<std::uint8_t, 32> digest(const std::uint8_t* data, std::size_t length);
  static std::string hex(const std::uint8_t* data, std::size_t length);
  static std::string hex(std::string_view text);
  static std::string toHex(const std::array<std::uint8_t, 32>& bytes);

private:
  void transform(const std::uint8_t block[64]);

  std::array<std::uint32_t, 8> _state;
  std::array<std::uint8_t, 64> _buffer;
  std::uint64_t _totalBits = 0;
  std::size_t _bufferLength = 0;
};

class Sha512 {
public:
  Sha512();
  void update(const std::uint8_t* data, std::size_t length);
  std::array<std::uint8_t, 64> finalize();

private:
  void transform(const std::uint8_t block[128]);

  std::array<std::uint64_t, 8> _state;
  std::array<std::uint8_t, 128> _buffer;
  std::uint64_t _totalBytesLow = 0;
  std::uint64_t _totalBytesHigh = 0;
  std::size_t _bufferLength = 0;
};

} // namespace margelo::nitro::ota
