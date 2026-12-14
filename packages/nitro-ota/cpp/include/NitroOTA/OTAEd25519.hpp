#pragma once

#include <cstddef>
#include <cstdint>
#include <string_view>
#include <vector>

namespace margelo::nitro::ota {

/// Decodes standard Base64 (with optional padding). Returns false on invalid input.
bool decodeBase64(std::string_view input, std::vector<std::uint8_t>& output);

/// Verifies an RFC 8032 Ed25519 signature over `message` using a 32-byte public key and 64-byte signature.
bool verifyEd25519Raw(
    const std::uint8_t publicKey[32],
    const std::uint8_t* message,
    std::size_t messageLength,
    const std::uint8_t signature[64]);

/// Convenience wrapper accepting Base64-encoded 32-byte public key and 64-byte signature.
bool verifyEd25519Base64(
    std::string_view publicKeyBase64,
    std::string_view message,
    std::string_view signatureBase64);

} // namespace margelo::nitro::ota
