#include <NitroOTA/OTAEd25519.hpp>
#include <NitroOTA/OTAHbcValidator.hpp>
#include <NitroOTA/OTAPatcher.hpp>
#include <NitroOTA/OTASha256.hpp>
#include <NitroOTA/OTAStore.hpp>
#include <cassert>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <stdexcept>
#include <iostream>
#include <vector>

using namespace margelo::nitro::ota;

static void writeBytes(const std::string& path, const std::vector<std::uint8_t>& bytes) {
  std::ofstream out(path, std::ios::binary | std::ios::trunc);
  assert(out.is_open());
  out.write(reinterpret_cast<const char*>(bytes.data()), static_cast<std::streamsize>(bytes.size()));
  out.close();
}

static std::vector<std::uint8_t> makeFakeHbc(std::uint32_t version, std::uint32_t bodySeed) {
  std::vector<std::uint8_t> buf(256, 0);
  const std::uint64_t magic = 0x1f1903c103bc1fc6ULL;
  std::memcpy(buf.data(), &magic, 8);
  std::memcpy(buf.data() + 8, &version, 4);
  const std::uint32_t fileLength = static_cast<std::uint32_t>(buf.size());
  std::memcpy(buf.data() + 32, &fileLength, 4);
  for (std::size_t i = 64; i < buf.size(); ++i) {
    buf[i] = static_cast<std::uint8_t>((i * 13 + bodySeed) & 0xffu);
  }
  return buf;
}

static void testSha256NistVectors() {
  assert(Sha256::hex("") == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert(Sha256::hex("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert(Sha256::hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq") ==
         "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
  std::cout << "[PASS] SHA-256 NIST vectors\n";
}

static void testEd25519Rfc8032Vectors() {
  // RFC 8032 Section 7.1 Test 1 (empty message)
  const std::uint8_t pub1[32] = {
      0xd7, 0x5a, 0x98, 0x01, 0x82, 0xb1, 0x0a, 0xb7, 0xd5, 0x4b, 0xfe, 0xd3, 0xc9, 0x64, 0x07, 0x3a,
      0x0e, 0xe1, 0x72, 0xf3, 0xda, 0xa6, 0x23, 0x25, 0xaf, 0x02, 0x1a, 0x68, 0xf7, 0x07, 0x51, 0x1a,
  };
  const std::uint8_t sig1[64] = {
      0xe5, 0x56, 0x43, 0x00, 0xc3, 0x60, 0xac, 0x72, 0x90, 0x86, 0xe2, 0xcc, 0x80, 0x6e, 0x82, 0x8a,
      0x84, 0x87, 0x7f, 0x1e, 0xb8, 0xe5, 0xd9, 0x74, 0xd8, 0x73, 0xe0, 0x65, 0x22, 0x49, 0x01, 0x55,
      0x5f, 0xb8, 0x82, 0x15, 0x90, 0xa3, 0x3b, 0xac, 0xc6, 0x1e, 0x39, 0x70, 0x1c, 0xf9, 0xb4, 0x6b,
      0xd2, 0x5b, 0xf5, 0xf0, 0x59, 0x5b, 0xbe, 0x24, 0x65, 0x51, 0x41, 0x43, 0x8e, 0x7a, 0x10, 0x0b,
  };
  assert(verifyEd25519Raw(pub1, nullptr, 0, sig1));
  std::uint8_t tampered[64];
  std::memcpy(tampered, sig1, 64);
  tampered[0] ^= 0x01;
  assert(!verifyEd25519Raw(pub1, nullptr, 0, tampered));

  // RFC 8032 Section 7.1 Test 2 (1-byte message 0x72)
  const std::uint8_t pub2[32] = {
      0x3d, 0x40, 0x17, 0xc3, 0xe8, 0x43, 0x89, 0x5a, 0x92, 0xb7, 0x0a, 0xa7, 0x4d, 0x1b, 0x7e, 0xbc,
      0x9c, 0x98, 0x2c, 0xcf, 0x2e, 0xc4, 0x96, 0x8c, 0xc0, 0xcd, 0x55, 0xf1, 0x2a, 0xf4, 0x66, 0x0c,
  };
  const std::uint8_t msg2[1] = {0x72};
  const std::uint8_t sig2[64] = {
      0x92, 0xa0, 0x09, 0xa9, 0xf0, 0xd4, 0xca, 0xb8, 0x72, 0x0e, 0x82, 0x0b, 0x5f, 0x64, 0x25, 0x40,
      0xa2, 0xb2, 0x7b, 0x54, 0x16, 0x50, 0x3f, 0x8f, 0xb3, 0x76, 0x22, 0x23, 0xeb, 0xdb, 0x69, 0xda,
      0x08, 0x5a, 0xc1, 0xe4, 0x3e, 0x15, 0x99, 0x6e, 0x45, 0x8f, 0x36, 0x13, 0xd0, 0xf1, 0x1d, 0x8c,
      0x38, 0x7b, 0x2e, 0xae, 0xb4, 0x30, 0x2a, 0xee, 0xb0, 0x0d, 0x29, 0x16, 0x12, 0xbb, 0x0c, 0x00,
  };
  assert(verifyEd25519Raw(pub2, msg2, 1, sig2));
  const std::uint8_t wrongMsg[1] = {0x73};
  assert(!verifyEd25519Raw(pub2, wrongMsg, 1, sig2));

  // Small-order public key (identity point y=1, x=0) with R=identity, S=0 must be rejected.
  std::uint8_t identityPub[32] = {0};
  identityPub[0] = 1;
  std::uint8_t zeroSig[64] = {0};
  zeroSig[0] = 1;
  assert(!verifyEd25519Raw(identityPub, msg2, 1, zeroSig));

  // Strict RFC 4648 base64 checks.
  std::vector<std::uint8_t> decoded;
  assert(!decodeBase64("AAAA====", decoded)); // excess padding
  assert(!decodeBase64("A", decoded));        // lone trailing char
  assert(!decodeBase64("AB-/", decoded));     // mixed standard and URL-safe
  assert(!decodeBase64("AB==", decoded));     // non-zero trailing bits
  assert(decodeBase64("AA==", decoded) && decoded.size() == 1 && decoded[0] == 0);
  std::cout << "[PASS] Ed25519 RFC 8032 vectors + strictness checks\n";
}

// A directory at the rename destination makes the atomic write fail even when CI runs as root.
class BlockStateWrites {
public:
  explicit BlockStateWrites(const std::string& root) : path(root + "/state.ota"), saved(path + ".saved") {
    std::filesystem::rename(path, saved);
    std::filesystem::create_directory(path);
  }

  ~BlockStateWrites() {
    std::filesystem::remove(path);
    std::filesystem::rename(saved, path);
  }

private:
  std::string path;
  std::string saved;
};

static void expectPersistenceError(auto action) {
  try {
    action();
    assert(false && "State write failure was ignored");
  } catch (const std::runtime_error& error) {
    assert(std::string(error.what()).find("persist") != std::string::npos);
  }
}

static void testStateWriteFailures(const std::string& tempDir) {
  const std::string root = tempDir + "/write-failures";
  const OTABinaryIdentity identity{"build", "base", "2026-01-01T00:00:00Z", "fp", "fw", 100, "", {}};
  const auto hbc = makeFakeHbc(100, 1);
  const auto sha = Sha256::hex(hbc.data(), hbc.size());
  const OTAReleaseRecord release{"candidate", "fp", "fw", sha, {{"icon", "bitmap", 1, sha}}};
  {
    OTAStore store(root);
    auto missingVersion = identity;
    missingVersion.hbcVersion = 0;
    try {
      store.configureBinary(missingVersion);
      assert(false && "Accepted a binary without a bytecode version");
    } catch (const std::invalid_argument&) {
      assert(!store.getBinaryIdentity().isValid());
    }
    store.configureBinary(identity);
    const auto tmp = store.makeTempPath("hbc");
    writeBytes(tmp, hbc);
    std::string error;
    assert(store.stageRawObject(tmp, sha, error));
    {
      BlockStateWrites blocked(root);
      assert(!store.commitStagedRelease(release, error));
      assert(store.getState().stagedReleaseId.empty());
    }
    assert(store.commitStagedRelease(release, error));
  }

  for (int attempt = 0; attempt < 4; ++attempt) {
    OTAStore store(root);
    store.configureBinary(identity);
    BlockStateWrites blocked(root);
    assert(!store.resolveBootRelease().isOTA);
    assert(store.getRunningReleaseId().empty());
    assert(!store.hasRunningImage("icon"));
    const auto state = store.getState();
    assert(state.launchAttempts == 0 && state.stagedReleaseId == release.releaseId);
  }
  {
    OTAStore store(root);
    store.configureBinary(identity);
    assert(store.resolveBootRelease(false).isOTA);
    BlockStateWrites blocked(root);
    assert(store.notifyForegroundLaunch(release.releaseId));
    assert(store.getRunningReleaseId().empty());
  }
  {
    OTAStore store(root);
    store.configureBinary(identity);
    assert(store.resolveBootRelease().isOTA);
    BlockStateWrites blocked(root);
    assert(!store.confirmLaunchReady(release.releaseId));
    assert(store.isLaunchUnconfirmed(release.releaseId));
    expectPersistenceError([&] { store.applyRevocations({release.releaseId}); });
    expectPersistenceError([&] { store.updateLastSeenCatalogVersion("scope", 42); });
    expectPersistenceError([&] { store.rollbackToEmbedded(); });
    const auto state = store.getState();
    assert(state.failedReleaseIds.empty() && state.stagedReleaseId == release.releaseId);
    assert(state.launchAttempts == 1 && state.activeReleaseId.empty());
    assert(store.getLastSeenCatalogVersion("scope") == 0);
  }
  {
    OTAStore store(root);
    store.configureBinary(identity);
    assert(store.resolveBootRelease().isOTA);
    assert(store.getState().launchAttempts == 2);
    assert(store.applyRevocations({release.releaseId}));
    assert(!store.confirmLaunchReady(release.releaseId));
    store.updateLastSeenCatalogVersion("scope", 42);
  }
  OTAStore reopened(root);
  reopened.configureBinary(identity);
  assert(!reopened.resolveBootRelease().isOTA);
  assert(reopened.getLastSeenCatalogVersion("scope") == 42);
  std::cout << "[PASS] OTAStore rejects incomplete binary identity and unpersisted state transitions\n";
}

static void testStoreLifecycleRollbackAndGc(const std::string& tempDir) {
  // 1. Fail closed when binary identity is empty.
  {
    OTAStore unconfigured(tempDir + "/store-empty-id");
    const auto hbc = makeFakeHbc(100, 99);
    const std::string sha = Sha256::hex(hbc.data(), hbc.size());
    const std::string tmp = unconfigured.makeTempPath("r0");
    writeBytes(tmp, hbc);
    std::string err;
    assert(unconfigured.stageRawObject(tmp, sha, err));
    OTAReleaseRecord rec{"rel_0", "", "", sha, {}};
    assert(!unconfigured.commitStagedRelease(rec, err));
  }

  // 2. Reject HBC with fileLength < kMinHbcHeaderSize.
  {
    auto badLen = makeFakeHbc(100, 7);
    const std::uint32_t zeroLen = 0;
    std::memcpy(badLen.data() + 32, &zeroLen, 4);
    const std::string p = tempDir + "/bad-len.hbc";
    writeBytes(p, badLen);
    assert(!validateHbcFile(p, 100).valid);
  }

  OTAStore store(tempDir + "/store");
  OTABinaryIdentity bin{"build-1", "base-sha-0", "2026-01-01T00:00:00Z", "fp-ios-1", "fw-1", 100, "", {}};
  store.configureBinary(bin);

  // Initially boots embedded.
  auto boot0 = store.resolveBootRelease();
  assert(!boot0.isOTA);

  // Reject raw JS source as HBC.
  const std::string badJsPath = tempDir + "/raw.js";
  writeBytes(badJsPath, std::vector<std::uint8_t>(200, 'a'));
  assert(!validateHbcFile(badJsPath, 100).valid);

  // Stage R1 (valid HBC + bitmap asset at 2x) and verify GC pins in-flight objects before commit!
  const auto hbc1 = makeFakeHbc(100, 1);
  const std::string hbc1Sha = Sha256::hex(hbc1.data(), hbc1.size());
  const std::string hbc1Tmp = store.makeTempPath("r1");
  writeBytes(hbc1Tmp, hbc1);
  std::string err;
  assert(store.stageRawObject(hbc1Tmp, hbc1Sha, err));
  // Running GC mid-download must NOT delete in-flight staged objects.
  assert(store.collectGarbage() == 0);
  assert(store.hasObject(hbc1Sha));

  const std::vector<std::uint8_t> imgBytes = {1, 2, 3, 4, 5, 6};
  const std::string imgSha = Sha256::hex(imgBytes.data(), imgBytes.size());
  const std::string imgTmp = store.makeTempPath("img");
  writeBytes(imgTmp, imgBytes);
  assert(store.stageRawObject(imgTmp, imgSha, err));

  OTAReleaseRecord r1{"rel_1", "fp-ios-1", "fw-1", hbc1Sha, {{"nitro_image_a", "bitmap", 2, imgSha}}};
  assert(store.commitStagedRelease(r1, err));

  // Boot R1 and confirm healthy.
  auto boot1 = store.resolveBootRelease();
  assert(boot1.isOTA && boot1.releaseId == "rel_1");
  assert(!store.notifyForegroundLaunch("rel_1"));
  assert(store.confirmLaunchReady("rel_1"));
  assert(store.hasRunningImage("nitro_image_a"));
  auto resolvedImg = store.resolveRunningImage("nitro_image_a", 3);
  assert(resolvedImg.has_value() && resolvedImg->scale == 2);

  // 3. Native crash-loop test: stage R2, simulate 2 native crashes BEFORE notifyForegroundLaunch ->
  // 3rd resolveBootRelease MUST automatically mark R2 failed and fall back to healthy R1!
  const auto hbc2 = makeFakeHbc(100, 2);
  const std::string hbc2Sha = Sha256::hex(hbc2.data(), hbc2.size());
  const std::string hbc2Tmp = store.makeTempPath("r2");
  writeBytes(hbc2Tmp, hbc2);
  assert(store.stageRawObject(hbc2Tmp, hbc2Sha, err));
  OTAReleaseRecord r2{"rel_2", "fp-ios-1", "fw-1", hbc2Sha, {}};
  assert(store.commitStagedRelease(r2, err));

  auto crash1 = store.resolveBootRelease(true);
  assert(crash1.isOTA && crash1.releaseId == "rel_2"); // attempt 1 (crashes natively before foreground)
  auto crash2 = store.resolveBootRelease(true);
  assert(crash2.isOTA && crash2.releaseId == "rel_2"); // attempt 2 (crashes natively before foreground)
  auto recovered = store.resolveBootRelease(true);
  assert(recovered.isOTA && recovered.releaseId == "rel_1"); // attempt 3 -> auto-rolled back to healthy R1!
  assert(!store.commitStagedRelease(r2, err));               // R2 is now blocklisted

  // 4. recordLaunchFailure on a staged release (R3) MUST preserve healthy active R1 (not drop to embedded!).
  const auto hbc3 = makeFakeHbc(100, 3);
  const std::string hbc3Sha = Sha256::hex(hbc3.data(), hbc3.size());
  const std::string hbc3Tmp = store.makeTempPath("r3");
  writeBytes(hbc3Tmp, hbc3);
  assert(store.stageRawObject(hbc3Tmp, hbc3Sha, err));
  OTAReleaseRecord r3{"rel_3", "fp-ios-1", "fw-1", hbc3Sha, {}};
  assert(store.commitStagedRelease(r3, err));
  auto boot3 = store.resolveBootRelease(true);
  assert(boot3.isOTA && boot3.releaseId == "rel_3");
  auto fallbackFromR3 = store.recordLaunchFailure("rel_3");
  assert(fallbackFromR3.isOTA && fallbackFromR3.releaseId == "rel_1");

  // 5. Confirm a second healthy release (R4 so previousHealthy == rel_1), then rollbackToEmbedded MUST clear
  // previousHealthyReleaseId too so next boot is embedded!
  const auto hbc4 = makeFakeHbc(100, 4);
  const std::string hbc4Sha = Sha256::hex(hbc4.data(), hbc4.size());
  const std::string hbc4Tmp = store.makeTempPath("r4");
  writeBytes(hbc4Tmp, hbc4);
  assert(store.stageRawObject(hbc4Tmp, hbc4Sha, err));
  OTAReleaseRecord r4{"rel_4", "fp-ios-1", "fw-1", hbc4Sha, {}};
  assert(store.commitStagedRelease(r4, err));
  auto boot4 = store.resolveBootRelease(true);
  assert(boot4.isOTA && boot4.releaseId == "rel_4");
  assert(store.confirmLaunchReady("rel_4"));
  assert(store.getState().previousHealthyReleaseId == "rel_1");

  store.rollbackToEmbedded();
  auto afterEmergencyRollback = store.resolveBootRelease(true);
  assert(!afterEmergencyRollback.isOTA);

  // 6. applyRevocations clears staged releases and flags running release revocation.
  assert(store.rollbackToRelease("rel_4"));
  assert(store.getState().stagedReleaseId == "rel_4");
  assert(!store.applyRevocations({"rel_4"})); // not currently running, but staged pointer cleared
  assert(store.getState().stagedReleaseId.empty());

  // 7. Cross-fingerprint catalogVersion reset (prevents lockout after native update).
  store.updateLastSeenCatalogVersion("production:fp-ios-1", 40);
  assert(store.getLastSeenCatalogVersion("production:fp-ios-1") == 40);
  OTABinaryIdentity binNewFp{"build-2", "base-sha-2", "2026-02-01T00:00:00Z", "fp-ios-2", "fw-2", 100, "", {}};
  store.configureBinary(binNewFp);
  assert(store.getLastSeenCatalogVersion("production:fp-ios-2") == 0);
  assert(store.getState().lastSeenCatalogVersion == 0);
  assert(store.hasObject(hbc1Sha)); // CAS objects preserved

  std::cout << "[PASS] OTAStore lifecycle, crash-loop, active-fallback, emergency rollback, revocations, cross-fp reset, GC\n";
}

int main(int argc, char** argv) {
  assert(argc >= 2);
  const std::string tempDir = argv[1];
  testSha256NistVectors();
  testEd25519Rfc8032Vectors();
  testStateWriteFailures(tempDir);
  testStoreLifecycleRollbackAndGc(tempDir);

  if (argc >= 9) {
    assert(verifyEd25519Base64(argv[2], argv[3], argv[4]));
    assert(!verifyEd25519Base64(argv[2], std::string(argv[3]) + "!", argv[4]));
    std::cout << "[PASS] Cross-language Node/Bun Ed25519 -> C++ verification\n";

    FileRandomAccessReader baseReader(argv[5]);
    assert(baseReader.isOpen());
    std::string baseSha;
    assert(computeReaderSha256(baseReader, baseSha));

    const std::string patchedOut = tempDir + "/patched.hbc";
    const auto patchRes = applyNotapat1Patch(baseReader, baseSha, argv[6], patchedOut, argv[7]);
    assert(patchRes.ok);
    assert(patchRes.sha256 == argv[7]);
    assert(validateHbcFile(patchedOut, 100).valid);
    std::cout << "[PASS] Cross-language TS NOTAPAT1 patch -> C++ streaming patcher + HBC validation\n";

    const std::string ungzipOut = tempDir + "/ungzipped.hbc";
    const auto gzRes = decompressGzipFile(argv[8], ungzipOut);
    assert(gzRes.ok);
    assert(gzRes.sha256 == argv[7]);
    assert(validateHbcFile(ungzipOut, 100).valid);
    std::cout << "[PASS] Cross-language TS gzip -> C++ streaming decompressor\n";
  }
  return 0;
}
