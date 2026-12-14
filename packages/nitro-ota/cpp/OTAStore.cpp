#include <NitroOTA/OTAStore.hpp>
#include <NitroOTA/OTAHbcValidator.hpp>
#include <NitroOTA/OTASha256.hpp>
#include <algorithm>
#include <atomic>
#include <cerrno>
#include <chrono>
#include <cstring>
#include <dirent.h>
#include <fcntl.h>
#include <fstream>
#include <random>
#include <set>
#include <sstream>
#include <sys/stat.h>
#include <unistd.h>

namespace margelo::nitro::ota {

namespace {

constexpr std::uint32_t kMaxUnconfirmedLaunches = 2;
constexpr std::size_t kMaxFailedHistory = 64;

class TempFileGuard {
public:
  explicit TempFileGuard(std::string path) : _path(std::move(path)) {}
  ~TempFileGuard() {
    if (_active && !_path.empty()) {
      ::unlink(_path.c_str());
    }
  }
  void release() noexcept { _active = false; }

private:
  std::string _path;
  bool _active = true;
};

bool isValidHexSha256(const std::string& value) {
  if (value.size() != 64) return false;
  for (char c : value) {
    const bool ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
    if (!ok) return false;
  }
  return true;
}

bool isSafeId(const std::string& value) {
  if (value.empty() || value.size() > 128) return false;
  for (char c : value) {
    const bool ok =
        (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.';
    if (!ok) return false;
  }
  return value != "." && value != ".." && value.find("..") == std::string::npos;
}

void mkdirRecursive(const std::string& path) {
  std::string current;
  for (std::size_t i = 0; i < path.size(); ++i) {
    current.push_back(path[i]);
    if (path[i] == '/' && current.size() > 1) {
      ::mkdir(current.c_str(), 0755);
    }
  }
  ::mkdir(path.c_str(), 0755);
}

void fsyncDirectory(const std::string& dirPath) {
  const int dirFd = ::open(dirPath.c_str(), O_RDONLY);
  if (dirFd >= 0) {
    ::fsync(dirFd);
    ::close(dirFd);
  }
}

bool atomicWriteFile(const std::string& dirPath, const std::string& finalPath, const std::string& contents) {
  static std::atomic<std::uint64_t> counter{0};
  const std::string tempPath = finalPath + ".tmp." + std::to_string(::getpid()) + "." + std::to_string(++counter);
  const int fd = ::open(tempPath.c_str(), O_WRONLY | O_CREAT | O_TRUNC, 0644);
  if (fd < 0) return false;

  std::size_t written = 0;
  while (written < contents.size()) {
    const ssize_t n = ::write(fd, contents.data() + written, contents.size() - written);
    if (n < 0 && errno == EINTR) continue;
    if (n <= 0) {
      ::close(fd);
      ::unlink(tempPath.c_str());
      return false;
    }
    written += static_cast<std::size_t>(n);
  }
  if (::fsync(fd) != 0) {
    ::close(fd);
    ::unlink(tempPath.c_str());
    return false;
  }
  ::close(fd);

  if (::rename(tempPath.c_str(), finalPath.c_str()) != 0) {
    ::unlink(tempPath.c_str());
    return false;
  }
  fsyncDirectory(dirPath);
  return true;
}

std::string generateInstallId() {
  std::random_device rd;
  std::array<std::uint8_t, 16> bytes{};
  for (std::size_t i = 0; i < bytes.size(); ++i) {
    bytes[i] = static_cast<std::uint8_t>(rd() & 0xffu);
  }
  static constexpr char kHex[] = "0123456789abcdef";
  std::string out(32, '0');
  for (std::size_t i = 0; i < bytes.size(); ++i) {
    out[i * 2] = kHex[(bytes[i] >> 4) & 0x0f];
    out[i * 2 + 1] = kHex[bytes[i] & 0x0f];
  }
  return out;
}

bool fileExists(const std::string& path) {
  struct stat st{};
  return ::stat(path.c_str(), &st) == 0 && S_ISREG(st.st_mode);
}

std::string escapeLineField(const std::string& value) {
  std::string out;
  out.reserve(value.size());
  for (char c : value) {
    if (c == '\n' || c == '\r' || c == '\t') continue;
    out.push_back(c);
  }
  return out;
}

} // namespace

std::string launchStateToString(OTALaunchState state) {
  switch (state) {
    case OTALaunchState::Embedded: return "embedded";
    case OTALaunchState::Staged: return "staged";
    case OTALaunchState::Launching: return "launching";
    case OTALaunchState::Healthy: return "healthy";
  }
  return "embedded";
}

OTALaunchState launchStateFromString(const std::string& value) {
  if (value == "staged") return OTALaunchState::Staged;
  if (value == "launching") return OTALaunchState::Launching;
  if (value == "healthy") return OTALaunchState::Healthy;
  return OTALaunchState::Embedded;
}

OTAStore::OTAStore(std::string rootDirectory) : _rootDir(std::move(rootDirectory)) {
  std::lock_guard<std::mutex> lock(_mutex);
  ensureDirectoriesLocked();
  sweepTempDirectoryLocked();
  loadStateLocked();
  if (_state.installId.empty()) {
    _state.installId = generateInstallId();
    persistStateLocked();
  }
}

void OTAStore::ensureDirectoriesLocked() const {
  mkdirRecursive(_rootDir);
  mkdirRecursive(_rootDir + "/objects");
  mkdirRecursive(_rootDir + "/releases");
  mkdirRecursive(_rootDir + "/tmp");
}

void OTAStore::sweepTempDirectoryLocked() const {
  const std::string tmpDir = _rootDir + "/tmp";
  if (DIR* dir = ::opendir(tmpDir.c_str())) {
    while (struct dirent* entry = ::readdir(dir)) {
      const std::string name = entry->d_name;
      if (name == "." || name == "..") continue;
      ::unlink((tmpDir + "/" + name).c_str());
    }
    ::closedir(dir);
  }
}

std::string OTAStore::objectPath(const std::string& sha256) const {
  return _rootDir + "/objects/" + sha256;
}

bool OTAStore::hasObject(const std::string& sha256) const {
  if (!isValidHexSha256(sha256)) return false;
  return fileExists(objectPath(sha256));
}

std::string OTAStore::makeTempPath(const std::string& prefix) const {
  static std::atomic<std::uint64_t> seq{0};
  const auto now = std::chrono::steady_clock::now().time_since_epoch().count();
  return _rootDir + "/tmp/" + prefix + "-" + std::to_string(now) + "-" + std::to_string(++seq);
}

void OTAStore::configureBinary(const OTABinaryIdentity& identity) {
  std::lock_guard<std::mutex> lock(_mutex);
  _binary = identity;
  const bool fingerprintChanged =
      !_state.fingerprint.empty() && !identity.fingerprint.empty() && _state.fingerprint != identity.fingerprint;
  const bool buildChanged =
      !_state.embeddedBuildId.empty() && !identity.embeddedBuildId.empty() &&
      _state.embeddedBuildId != identity.embeddedBuildId;

  if (buildChanged || fingerprintChanged) {
    // Store binary changed: invalidate active/staged OTA pointers so stale OTAs never shadow a newer store build,
    // while keeping CAS objects on disk for future patch reuse.
    _state.activeReleaseId.clear();
    _state.stagedReleaseId.clear();
    _state.previousHealthyReleaseId.clear();
    _state.launchingReleaseId.clear();
    _state.launchState = OTALaunchState::Embedded;
    _state.launchAttempts = 0;
    _state.failedReleaseIds.clear();
  }
  if (fingerprintChanged) {
    // Catalog versions are numbered per (app, platform, channel, fingerprint) starting at 1,
    // so a new native fingerprint starts fresh instead of rejecting lower catalog versions.
    _state.lastSeenCatalogVersion = 0;
    _state.catalogVersions.clear();
  }
  _state.embeddedBuildId = identity.embeddedBuildId;
  _state.fingerprint = identity.fingerprint;
  persistStateLocked();
}

OTABinaryIdentity OTAStore::getBinaryIdentity() const {
  std::lock_guard<std::mutex> lock(_mutex);
  return _binary;
}

OTAStoreState OTAStore::getState() const {
  std::lock_guard<std::mutex> lock(_mutex);
  return _state;
}

std::string OTAStore::getRunningReleaseId() const {
  std::lock_guard<std::mutex> lock(_mutex);
  return _runningReleaseId;
}

bool OTAStore::isLaunchUnconfirmed(const std::string& releaseId) const {
  std::lock_guard<std::mutex> lock(_mutex);
  return !releaseId.empty() && _runningReleaseId == releaseId &&
         _state.launchingReleaseId == releaseId &&
         _state.launchState == OTALaunchState::Launching;
}

bool OTAStore::isFailedLocked(const std::string& releaseId) const {
  return std::find(_state.failedReleaseIds.begin(), _state.failedReleaseIds.end(), releaseId) !=
         _state.failedReleaseIds.end();
}

void OTAStore::markFailedLocked(const std::string& releaseId) {
  if (releaseId.empty() || isFailedLocked(releaseId)) return;
  _state.failedReleaseIds.push_back(releaseId);
  if (_state.failedReleaseIds.size() > kMaxFailedHistory) {
    _state.failedReleaseIds.erase(_state.failedReleaseIds.begin());
  }
}

void OTAStore::activateAssetSnapshotLocked(const std::optional<OTAReleaseRecord>& release) {
  _runningBitmaps.clear();
  _runningFonts.clear();
  if (!release.has_value()) return;
  for (const auto& asset : release->assets) {
    if (!isValidHexSha256(asset.sha256)) continue;
    const std::string path = objectPath(asset.sha256);
    if (!fileExists(path)) continue;
    if (asset.kind == "font") {
      _runningFonts[asset.name] = path;
    } else if (asset.kind == "bitmap" && asset.scale >= 1 && asset.scale <= 3) {
      _runningBitmaps[asset.name][asset.scale] = path;
    }
  }
}

bool OTAStore::verifyReleaseObjectsLocked(const OTAReleaseRecord& release, std::string& error) const {
  if (!isSafeId(release.releaseId)) {
    error = "Invalid releaseId.";
    return false;
  }
  // Fail closed when the running binary lacks embedded OTA identity metadata.
  if (_binary.fingerprint.empty() || _binary.frameworkId.empty()) {
    error = "Running binary has no embedded OTA fingerprint or frameworkId.";
    return false;
  }
  if (release.fingerprint != _binary.fingerprint) {
    error = "Release fingerprint does not match the running binary.";
    return false;
  }
  if (release.frameworkId != _binary.frameworkId) {
    error = "Release static frameworkId does not match the running binary.";
    return false;
  }
  if (!isValidHexSha256(release.launchAssetSha256) || !fileExists(objectPath(release.launchAssetSha256))) {
    error = "Release launch asset object is missing from CAS.";
    return false;
  }
  const auto hbc = validateHbcFile(objectPath(release.launchAssetSha256), _binary.hbcVersion);
  if (!hbc.valid) {
    error = hbc.error;
    return false;
  }
  for (const auto& asset : release.assets) {
    if (asset.name.empty()) {
      error = "Release asset is missing a name.";
      return false;
    }
    if (asset.kind == "bitmap") {
      if (asset.scale < 1 || asset.scale > 3) {
        error = "Bitmap asset " + asset.name + " has invalid scale.";
        return false;
      }
    } else if (asset.kind != "font") {
      error = "Release asset " + asset.name + " has unsupported kind: " + asset.kind + ".";
      return false;
    }
    if (!isValidHexSha256(asset.sha256) || !fileExists(objectPath(asset.sha256))) {
      error = "Release asset " + asset.name + " is missing from CAS.";
      return false;
    }
  }
  return true;
}

OTABootSelection OTAStore::resolveBootRelease(bool countAttempt) {
  std::lock_guard<std::mutex> lock(_mutex);
  OTABootSelection selection;
  _currentBootCounted = false;

  // Candidate priority: staged -> active -> previousHealthy -> embedded.
  std::vector<std::string> candidates;
  auto pushUnique = [&candidates](const std::string& id) {
    if (!id.empty() && std::find(candidates.begin(), candidates.end(), id) == candidates.end()) {
      candidates.push_back(id);
    }
  };
  pushUnique(_state.stagedReleaseId);
  pushUnique(_state.activeReleaseId);
  pushUnique(_state.previousHealthyReleaseId);

  for (const auto& candidateId : candidates) {
    if (isFailedLocked(candidateId)) {
      if (_state.stagedReleaseId == candidateId) _state.stagedReleaseId.clear();
      if (_state.activeReleaseId == candidateId) _state.activeReleaseId.clear();
      if (_state.previousHealthyReleaseId == candidateId) _state.previousHealthyReleaseId.clear();
      if (_state.launchingReleaseId == candidateId) {
        _state.launchingReleaseId.clear();
        _state.launchAttempts = 0;
      }
      continue;
    }

    const bool isUnconfirmedCandidate =
        (candidateId == _state.stagedReleaseId) ||
        (candidateId == _state.launchingReleaseId && _state.launchState == OTALaunchState::Launching);

    if (isUnconfirmedCandidate && countAttempt) {
      if (_state.launchingReleaseId != candidateId) {
        _state.launchingReleaseId = candidateId;
        _state.launchAttempts = 0;
      }
      // If previous boots crashed before JS confirmLaunchReady() (including native eval/mount crashes),
      // reject this candidate immediately before booting it again.
      if (_state.launchAttempts >= kMaxUnconfirmedLaunches) {
        markFailedLocked(candidateId);
        if (_state.stagedReleaseId == candidateId) _state.stagedReleaseId.clear();
        if (_state.activeReleaseId == candidateId) _state.activeReleaseId.clear();
        if (_state.previousHealthyReleaseId == candidateId) _state.previousHealthyReleaseId.clear();
        _state.launchingReleaseId.clear();
        _state.launchAttempts = 0;
        continue;
      }
    }

    const auto record = loadReleaseRecordLocked(candidateId);
    if (!record.has_value()) {
      if (_state.stagedReleaseId == candidateId) _state.stagedReleaseId.clear();
      if (_state.activeReleaseId == candidateId) _state.activeReleaseId.clear();
      if (_state.previousHealthyReleaseId == candidateId) _state.previousHealthyReleaseId.clear();
      if (_state.launchingReleaseId == candidateId) {
        _state.launchingReleaseId.clear();
        _state.launchAttempts = 0;
      }
      continue;
    }

    std::string error;
    if (!verifyReleaseObjectsLocked(*record, error)) {
      markFailedLocked(candidateId);
      if (_state.stagedReleaseId == candidateId) _state.stagedReleaseId.clear();
      if (_state.activeReleaseId == candidateId) _state.activeReleaseId.clear();
      if (_state.previousHealthyReleaseId == candidateId) _state.previousHealthyReleaseId.clear();
      if (_state.launchingReleaseId == candidateId) {
        _state.launchingReleaseId.clear();
        _state.launchAttempts = 0;
      }
      continue;
    }

    selection.isOTA = true;
    selection.releaseId = record->releaseId;
    selection.launchAssetPath = objectPath(record->launchAssetSha256);
    selection.launchAssetSha256 = record->launchAssetSha256;
    _runningReleaseId = record->releaseId;
    activateAssetSnapshotLocked(record);

    if (isUnconfirmedCandidate) {
      _state.launchingReleaseId = record->releaseId;
      _state.launchState = OTALaunchState::Launching;
      if (countAttempt) {
        _state.launchAttempts += 1;
        _currentBootCounted = true;
      }
    } else {
      _state.launchingReleaseId.clear();
      _state.launchState = OTALaunchState::Healthy;
      _state.launchAttempts = 0;
    }
    persistStateLocked();
    return selection;
  }

  _runningReleaseId.clear();
  activateAssetSnapshotLocked(std::nullopt);
  _state.launchingReleaseId.clear();
  _state.launchState = OTALaunchState::Embedded;
  _state.launchAttempts = 0;
  persistStateLocked();
  return selection;
}

bool OTAStore::notifyForegroundLaunch(const std::string& releaseId) {
  std::lock_guard<std::mutex> lock(_mutex);
  if (releaseId.empty() || releaseId != _runningReleaseId) return false;
  if (_state.launchState != OTALaunchState::Launching || _state.launchingReleaseId != releaseId) return false;

  if (!_currentBootCounted) {
    _state.launchAttempts += 1;
    _currentBootCounted = true;
  }
  if (_state.launchAttempts > kMaxUnconfirmedLaunches) {
    // Exceeded foreground boot budget without JS confirmReady(): mark failed and roll back.
    recordLaunchFailureLocked(releaseId);
    return true;
  }
  persistStateLocked();
  return false;
}

bool OTAStore::confirmLaunchReady(const std::string& releaseId) {
  std::lock_guard<std::mutex> lock(_mutex);
  if (releaseId.empty() || releaseId != _runningReleaseId) return false;

  if (!_state.activeReleaseId.empty() && _state.activeReleaseId != releaseId && !isFailedLocked(_state.activeReleaseId)) {
    _state.previousHealthyReleaseId = _state.activeReleaseId;
  }
  _state.activeReleaseId = releaseId;
  if (_state.stagedReleaseId == releaseId) {
    _state.stagedReleaseId.clear();
  }
  if (_state.launchingReleaseId == releaseId) {
    _state.launchingReleaseId.clear();
  }
  _state.launchState = OTALaunchState::Healthy;
  _state.launchAttempts = 0;
  _currentBootCounted = false;
  persistStateLocked();
  return true;
}

OTABootSelection OTAStore::recordLaunchFailureLocked(const std::string& releaseId) {
  if (!releaseId.empty()) {
    markFailedLocked(releaseId);
    if (_state.stagedReleaseId == releaseId) _state.stagedReleaseId.clear();
    if (_state.activeReleaseId == releaseId) _state.activeReleaseId.clear();
    if (_state.previousHealthyReleaseId == releaseId) _state.previousHealthyReleaseId.clear();
    if (_state.launchingReleaseId == releaseId) _state.launchingReleaseId.clear();
  }
  _state.launchAttempts = 0;
  _currentBootCounted = false;

  // Prefer the existing healthy active release (when a staged update failed), then previousHealthy, then embedded.
  std::vector<std::string> fallbacks;
  if (!_state.activeReleaseId.empty() && _state.activeReleaseId != releaseId && !isFailedLocked(_state.activeReleaseId)) {
    fallbacks.push_back(_state.activeReleaseId);
  }
  if (!_state.previousHealthyReleaseId.empty() &&
      _state.previousHealthyReleaseId != releaseId &&
      _state.previousHealthyReleaseId != _state.activeReleaseId &&
      !isFailedLocked(_state.previousHealthyReleaseId)) {
    fallbacks.push_back(_state.previousHealthyReleaseId);
  }

  for (const auto& fallbackId : fallbacks) {
    const auto fallback = loadReleaseRecordLocked(fallbackId);
    std::string error;
    if (fallback.has_value() && verifyReleaseObjectsLocked(*fallback, error)) {
      _state.activeReleaseId = fallback->releaseId;
      _state.launchingReleaseId.clear();
      _state.launchState = OTALaunchState::Healthy;
      _runningReleaseId = fallback->releaseId;
      activateAssetSnapshotLocked(fallback);
      persistStateLocked();
      return OTABootSelection{true, fallback->releaseId, objectPath(fallback->launchAssetSha256), fallback->launchAssetSha256};
    }
  }

  _state.activeReleaseId.clear();
  _state.previousHealthyReleaseId.clear();
  _state.launchingReleaseId.clear();
  _state.launchState = OTALaunchState::Embedded;
  _runningReleaseId.clear();
  activateAssetSnapshotLocked(std::nullopt);
  persistStateLocked();
  return OTABootSelection{};
}

OTABootSelection OTAStore::recordLaunchFailure(const std::string& releaseId) {
  std::lock_guard<std::mutex> lock(_mutex);
  return recordLaunchFailureLocked(releaseId);
}

bool OTAStore::reportUnconfirmedLaunchError() {
  std::lock_guard<std::mutex> lock(_mutex);
  if (_runningReleaseId.empty() ||
      _state.launchState != OTALaunchState::Launching ||
      _state.launchingReleaseId != _runningReleaseId) {
    return false;
  }
  recordLaunchFailureLocked(_runningReleaseId);
  return true;
}

void OTAStore::rollbackToEmbedded() {
  std::lock_guard<std::mutex> lock(_mutex);
  _state.stagedReleaseId.clear();
  _state.activeReleaseId.clear();
  _state.previousHealthyReleaseId.clear();
  _state.launchingReleaseId.clear();
  _state.launchState = OTALaunchState::Embedded;
  _state.launchAttempts = 0;
  _currentBootCounted = false;
  persistStateLocked();
}

bool OTAStore::rollbackToRelease(const std::string& releaseId) {
  std::lock_guard<std::mutex> lock(_mutex);
  if (releaseId.empty() || isFailedLocked(releaseId)) return false;
  const auto record = loadReleaseRecordLocked(releaseId);
  if (!record.has_value()) return false;
  std::string error;
  if (!verifyReleaseObjectsLocked(*record, error)) return false;
  _state.stagedReleaseId = releaseId;
  // Do not clobber an active unconfirmed launch in progress; next boot resolves stagedReleaseId.
  if (_state.launchState != OTALaunchState::Launching) {
    _state.launchState = OTALaunchState::Staged;
    _state.launchAttempts = 0;
  }
  return persistStateLocked();
}

bool OTAStore::applyRevocations(const std::vector<std::string>& revokedReleaseIds) {
  std::lock_guard<std::mutex> lock(_mutex);
  bool changed = false;
  bool runningRevoked = false;
  for (const auto& releaseId : revokedReleaseIds) {
    if (releaseId.empty()) continue;
    if (!isFailedLocked(releaseId)) {
      markFailedLocked(releaseId);
      changed = true;
    }
    if (_state.stagedReleaseId == releaseId) {
      _state.stagedReleaseId.clear();
      changed = true;
    }
    if (_state.activeReleaseId == releaseId) {
      _state.activeReleaseId.clear();
      changed = true;
    }
    if (_state.previousHealthyReleaseId == releaseId) {
      _state.previousHealthyReleaseId.clear();
      changed = true;
    }
    if (_state.launchingReleaseId == releaseId) {
      _state.launchingReleaseId.clear();
      _state.launchAttempts = 0;
      changed = true;
    }
    if (_runningReleaseId == releaseId) {
      runningRevoked = true;
    }
  }
  if (changed) {
    if (_state.activeReleaseId.empty() && _state.stagedReleaseId.empty() && _state.launchingReleaseId.empty()) {
      _state.launchState = OTALaunchState::Embedded;
    }
    persistStateLocked();
  }
  return runningRevoked;
}

std::uint64_t OTAStore::getLastSeenCatalogVersion(const std::string& scopeKey) const {
  std::lock_guard<std::mutex> lock(_mutex);
  if (scopeKey.empty()) return _state.lastSeenCatalogVersion;
  const auto it = _state.catalogVersions.find(scopeKey);
  if (it == _state.catalogVersions.end()) return 0;
  return it->second;
}

void OTAStore::updateLastSeenCatalogVersion(const std::string& scopeKey, std::uint64_t version) {
  std::lock_guard<std::mutex> lock(_mutex);
  bool changed = false;
  if (!scopeKey.empty()) {
    const std::string safeScope = escapeLineField(scopeKey);
    const auto it = _state.catalogVersions.find(safeScope);
    if (it == _state.catalogVersions.end() || version > it->second) {
      _state.catalogVersions[safeScope] = version;
      changed = true;
    }
  }
  if (version > _state.lastSeenCatalogVersion) {
    _state.lastSeenCatalogVersion = version;
    changed = true;
  }
  if (changed) {
    persistStateLocked();
  }
}

bool OTAStore::commitTempToObjectLocked(const std::string& tempPath, const std::string& sha256, std::string& error) {
  if (!isValidHexSha256(sha256)) {
    ::unlink(tempPath.c_str());
    error = "Invalid SHA-256 object key.";
    return false;
  }
  const std::string destination = objectPath(sha256);
  // Strictly write-once: never overwrite an existing object because Hermes may have it mmap'd.
  if (fileExists(destination)) {
    ::unlink(tempPath.c_str());
    _sessionPinnedObjects.insert(sha256);
    return true;
  }
  if (::rename(tempPath.c_str(), destination.c_str()) != 0) {
    ::unlink(tempPath.c_str());
    error = "Failed to atomically commit CAS object.";
    return false;
  }
  fsyncDirectory(_rootDir + "/objects");
  _sessionPinnedObjects.insert(sha256);
  return true;
}

bool OTAStore::stageRawObject(const std::string& sourceTempPath, const std::string& expectedSha256, std::string& error) {
  TempFileGuard sourceGuard(sourceTempPath);
  if (!isValidHexSha256(expectedSha256)) {
    error = "Invalid expected SHA-256.";
    return false;
  }
  std::string actualSha;
  if (!computeFileSha256(sourceTempPath, actualSha)) {
    error = "Failed to read temp object for SHA-256 verification.";
    return false;
  }
  if (actualSha != expectedSha256) {
    error = "Downloaded object SHA-256 mismatch.";
    return false;
  }
  const int fd = ::open(sourceTempPath.c_str(), O_RDWR);
  if (fd >= 0) {
    ::fsync(fd);
    ::close(fd);
  }
  std::lock_guard<std::mutex> lock(_mutex);
  sourceGuard.release();
  return commitTempToObjectLocked(sourceTempPath, expectedSha256, error);
}

bool OTAStore::stageCompressedLaunchAsset(
    const std::string& gzipTempPath,
    const std::string& expectedSha256,
    std::string& error) {
  TempFileGuard gzipGuard(gzipTempPath);
  if (!isValidHexSha256(expectedSha256)) {
    error = "Invalid expected launch asset SHA-256.";
    return false;
  }
  if (hasObject(expectedSha256)) {
    std::lock_guard<std::mutex> lock(_mutex);
    _sessionPinnedObjects.insert(expectedSha256);
    return true;
  }
  const std::string decodedTemp = makeTempPath("hbc-gzip");
  TempFileGuard decodedGuard(decodedTemp);
  const auto res = decompressGzipFile(gzipTempPath, decodedTemp);
  if (!res.ok) {
    error = res.error;
    return false;
  }
  if (res.sha256 != expectedSha256) {
    error = "Decompressed launch asset SHA-256 mismatch.";
    return false;
  }

  std::uint32_t expectedHbcVersion = 0;
  {
    std::lock_guard<std::mutex> lock(_mutex);
    expectedHbcVersion = _binary.hbcVersion;
  }
  const auto hbc = validateHbcFile(decodedTemp, expectedHbcVersion);
  if (!hbc.valid) {
    error = hbc.error;
    return false;
  }

  std::lock_guard<std::mutex> lock(_mutex);
  decodedGuard.release();
  return commitTempToObjectLocked(decodedTemp, expectedSha256, error);
}

bool OTAStore::applyPatchAndStageLaunchAsset(
    const RandomAccessReader& baseReader,
    const std::string& expectedBaseSha256,
    const std::string& patchTempPath,
    const std::string& expectedTargetSha256,
    std::string& error) {
  TempFileGuard patchGuard(patchTempPath);
  if (!isValidHexSha256(expectedTargetSha256)) {
    error = "Invalid expected target SHA-256.";
    return false;
  }
  if (hasObject(expectedTargetSha256)) {
    std::lock_guard<std::mutex> lock(_mutex);
    _sessionPinnedObjects.insert(expectedTargetSha256);
    return true;
  }
  const std::string patchedTemp = makeTempPath("hbc-patch");
  TempFileGuard patchedGuard(patchedTemp);
  const auto res = applyNotapat1Patch(baseReader, expectedBaseSha256, patchTempPath, patchedTemp, expectedTargetSha256);
  if (!res.ok) {
    error = res.error;
    return false;
  }

  std::uint32_t expectedHbcVersion = 0;
  {
    std::lock_guard<std::mutex> lock(_mutex);
    expectedHbcVersion = _binary.hbcVersion;
  }
  const auto hbc = validateHbcFile(patchedTemp, expectedHbcVersion);
  if (!hbc.valid) {
    error = hbc.error;
    return false;
  }

  std::lock_guard<std::mutex> lock(_mutex);
  patchedGuard.release();
  return commitTempToObjectLocked(patchedTemp, expectedTargetSha256, error);
}

bool OTAStore::commitStagedRelease(const OTAReleaseRecord& release, std::string& error) {
  std::lock_guard<std::mutex> lock(_mutex);
  if (isFailedLocked(release.releaseId)) {
    error = "Release " + release.releaseId + " is blocklisted after a previous launch failure.";
    return false;
  }
  if (!verifyReleaseObjectsLocked(release, error)) {
    return false;
  }
  if (!saveReleaseRecordLocked(release, error)) {
    return false;
  }
  _state.stagedReleaseId = release.releaseId;
  // Never clobber an active Launching state for the currently running release.
  if (_state.launchState != OTALaunchState::Launching) {
    _state.launchState = OTALaunchState::Staged;
    _state.launchAttempts = 0;
  }
  if (!persistStateLocked()) {
    error = "Failed to persist OTA store state.";
    return false;
  }
  _sessionPinnedObjects.clear();
  return true;
}

std::optional<OTAResolvedBitmap> OTAStore::resolveRunningImage(const std::string& name, int displayScale) const {
  std::lock_guard<std::mutex> lock(_mutex);
  const auto it = _runningBitmaps.find(name);
  if (it == _runningBitmaps.end() || it->second.empty()) return std::nullopt;

  // Match UIKit/Android preference: highest scale <= displayScale, else smallest available.
  std::array<int, 3> order = {1, 2, 3};
  if (displayScale >= 3) order = {3, 2, 1};
  else if (displayScale == 2) order = {2, 1, 3};

  for (int scale : order) {
    const auto scaleIt = it->second.find(scale);
    if (scaleIt != it->second.end()) {
      return OTAResolvedBitmap{scaleIt->second, scale};
    }
  }
  return std::nullopt;
}

bool OTAStore::hasRunningImage(const std::string& name) const {
  std::lock_guard<std::mutex> lock(_mutex);
  const auto it = _runningBitmaps.find(name);
  return it != _runningBitmaps.end() && !it->second.empty();
}

std::optional<std::string> OTAStore::resolveRunningFont(const std::string& name) const {
  std::lock_guard<std::mutex> lock(_mutex);
  const auto it = _runningFonts.find(name);
  if (it == _runningFonts.end()) return std::nullopt;
  return it->second;
}

std::size_t OTAStore::collectGarbage() {
  std::lock_guard<std::mutex> lock(_mutex);
  std::set<std::string> pinnedReleases;
  if (!_runningReleaseId.empty()) pinnedReleases.insert(_runningReleaseId);
  if (!_state.activeReleaseId.empty()) pinnedReleases.insert(_state.activeReleaseId);
  if (!_state.stagedReleaseId.empty()) pinnedReleases.insert(_state.stagedReleaseId);
  if (!_state.previousHealthyReleaseId.empty()) pinnedReleases.insert(_state.previousHealthyReleaseId);
  if (!_state.launchingReleaseId.empty()) pinnedReleases.insert(_state.launchingReleaseId);

  std::set<std::string> pinnedObjects = _sessionPinnedObjects;
  for (const auto& relId : pinnedReleases) {
    const auto rec = loadReleaseRecordLocked(relId);
    if (!rec.has_value()) continue;
    pinnedObjects.insert(rec->launchAssetSha256);
    for (const auto& asset : rec->assets) pinnedObjects.insert(asset.sha256);
  }

  std::size_t removed = 0;

  // Sweep unpinned release records.
  const std::string releasesDir = _rootDir + "/releases";
  if (DIR* dir = ::opendir(releasesDir.c_str())) {
    while (struct dirent* entry = ::readdir(dir)) {
      const std::string name = entry->d_name;
      if (name == "." || name == "..") continue;
      if (name.size() <= 4 || name.substr(name.size() - 4) != ".ota") continue;
      const std::string relId = name.substr(0, name.size() - 4);
      if (pinnedReleases.find(relId) == pinnedReleases.end()) {
        if (::unlink((releasesDir + "/" + name).c_str()) == 0) removed += 1;
      }
    }
    ::closedir(dir);
  }

  // Sweep unpinned CAS objects.
  const std::string objectsDir = _rootDir + "/objects";
  if (DIR* dir = ::opendir(objectsDir.c_str())) {
    while (struct dirent* entry = ::readdir(dir)) {
      const std::string name = entry->d_name;
      if (name == "." || name == "..") continue;
      if (pinnedObjects.find(name) == pinnedObjects.end()) {
        if (::unlink((objectsDir + "/" + name).c_str()) == 0) removed += 1;
      }
    }
    ::closedir(dir);
  }

  return removed;
}

std::optional<OTAReleaseRecord> OTAStore::loadReleaseRecord(const std::string& releaseId) const {
  std::lock_guard<std::mutex> lock(_mutex);
  return loadReleaseRecordLocked(releaseId);
}

bool OTAStore::saveReleaseRecordLocked(const OTAReleaseRecord& release, std::string& error) const {
  std::ostringstream out;
  out << "releaseId\t" << escapeLineField(release.releaseId) << "\n";
  out << "fingerprint\t" << escapeLineField(release.fingerprint) << "\n";
  out << "frameworkId\t" << escapeLineField(release.frameworkId) << "\n";
  out << "launchAssetSha256\t" << escapeLineField(release.launchAssetSha256) << "\n";
  for (const auto& asset : release.assets) {
    out << "asset\t" << escapeLineField(asset.kind) << "\t" << escapeLineField(asset.name) << "\t"
        << asset.scale << "\t" << escapeLineField(asset.sha256) << "\n";
  }
  const std::string path = _rootDir + "/releases/" + release.releaseId + ".ota";
  if (!atomicWriteFile(_rootDir + "/releases", path, out.str())) {
    error = "Failed to persist release record.";
    return false;
  }
  return true;
}

std::optional<OTAReleaseRecord> OTAStore::loadReleaseRecordLocked(const std::string& releaseId) const {
  if (!isSafeId(releaseId)) return std::nullopt;
  const std::string path = _rootDir + "/releases/" + releaseId + ".ota";
  std::ifstream in(path);
  if (!in.is_open()) return std::nullopt;

  OTAReleaseRecord record;
  std::string line;
  while (std::getline(in, line)) {
    std::vector<std::string> fields;
    std::size_t start = 0;
    while (true) {
      const std::size_t tab = line.find('\t', start);
      if (tab == std::string::npos) {
        fields.push_back(line.substr(start));
        break;
      }
      fields.push_back(line.substr(start, tab - start));
      start = tab + 1;
    }
    if (fields.size() >= 2 && fields[0] == "releaseId") record.releaseId = fields[1];
    else if (fields.size() >= 2 && fields[0] == "fingerprint") record.fingerprint = fields[1];
    else if (fields.size() >= 2 && fields[0] == "frameworkId") record.frameworkId = fields[1];
    else if (fields.size() >= 2 && fields[0] == "launchAssetSha256") record.launchAssetSha256 = fields[1];
    else if (fields.size() >= 5 && fields[0] == "asset") {
      OTAReleaseAssetRecord asset;
      asset.kind = fields[1];
      asset.name = fields[2];
      asset.scale = std::atoi(fields[3].c_str());
      asset.sha256 = fields[4];
      record.assets.push_back(std::move(asset));
    }
  }
  if (record.releaseId.empty() || record.launchAssetSha256.empty()) return std::nullopt;
  return record;
}

void OTAStore::loadStateLocked() {
  const std::string path = _rootDir + "/state.ota";
  std::ifstream in(path);
  if (!in.is_open()) return;

  std::string line;
  while (std::getline(in, line)) {
    const std::size_t tab = line.find('\t');
    if (tab == std::string::npos) continue;
    const std::string key = line.substr(0, tab);
    const std::string value = line.substr(tab + 1);
    if (key == "embeddedBuildId") _state.embeddedBuildId = value;
    else if (key == "fingerprint") _state.fingerprint = value;
    else if (key == "installId") _state.installId = value;
    else if (key == "lastSeenCatalogVersion") _state.lastSeenCatalogVersion = std::strtoull(value.c_str(), nullptr, 10);
    else if (key == "catalogVersion") {
      const std::size_t secondTab = value.find('\t');
      if (secondTab != std::string::npos) {
        const std::string scope = value.substr(0, secondTab);
        const std::uint64_t ver = std::strtoull(value.substr(secondTab + 1).c_str(), nullptr, 10);
        if (!scope.empty()) _state.catalogVersions[scope] = ver;
      }
    } else if (key == "activeReleaseId") _state.activeReleaseId = value;
    else if (key == "stagedReleaseId") _state.stagedReleaseId = value;
    else if (key == "previousHealthyReleaseId") _state.previousHealthyReleaseId = value;
    else if (key == "launchingReleaseId") _state.launchingReleaseId = value;
    else if (key == "launchState") _state.launchState = launchStateFromString(value);
    else if (key == "launchAttempts") _state.launchAttempts = static_cast<std::uint32_t>(std::strtoul(value.c_str(), nullptr, 10));
    else if (key == "failed" && !value.empty()) _state.failedReleaseIds.push_back(value);
  }
}

bool OTAStore::persistStateLocked() const {
  std::ostringstream out;
  out << "embeddedBuildId\t" << escapeLineField(_state.embeddedBuildId) << "\n";
  out << "fingerprint\t" << escapeLineField(_state.fingerprint) << "\n";
  out << "installId\t" << escapeLineField(_state.installId) << "\n";
  out << "lastSeenCatalogVersion\t" << _state.lastSeenCatalogVersion << "\n";
  for (const auto& [scope, ver] : _state.catalogVersions) {
    out << "catalogVersion\t" << escapeLineField(scope) << "\t" << ver << "\n";
  }
  out << "activeReleaseId\t" << escapeLineField(_state.activeReleaseId) << "\n";
  out << "stagedReleaseId\t" << escapeLineField(_state.stagedReleaseId) << "\n";
  out << "previousHealthyReleaseId\t" << escapeLineField(_state.previousHealthyReleaseId) << "\n";
  out << "launchingReleaseId\t" << escapeLineField(_state.launchingReleaseId) << "\n";
  out << "launchState\t" << launchStateToString(_state.launchState) << "\n";
  out << "launchAttempts\t" << _state.launchAttempts << "\n";
  for (const auto& failed : _state.failedReleaseIds) {
    out << "failed\t" << escapeLineField(failed) << "\n";
  }
  return atomicWriteFile(_rootDir, _rootDir + "/state.ota", out.str());
}

} // namespace margelo::nitro::ota
