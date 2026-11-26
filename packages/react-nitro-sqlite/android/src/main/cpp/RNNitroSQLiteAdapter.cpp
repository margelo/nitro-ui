#include "HybridNitroSQLite.hpp"
#include "HybridNitroSQLiteOnLoad.hpp"
#include <cstdlib>
#include <fbjni/fbjni.h>
#include <mutex>
#include <stdexcept>

namespace margelo::nitro::rnnitrosqlite {

namespace {

  struct JDatabaseDirectories : facebook::jni::JavaClass<JDatabaseDirectories> {
    static constexpr auto kJavaDescriptor = "Lcom/margelo/nitro/rnnitrosqlite/DatabaseDirectories;";
  };

} // namespace

void HybridNitroSQLiteOnLoad::init() {
  const auto directories = JDatabaseDirectories::javaClassStatic();
  static const auto getDocPath = directories->getStaticMethod<jstring()>("getDocPath");
  static const auto getCachePath = directories->getStaticMethod<jstring()>("getCachePath");
  const std::string docPath = getDocPath(directories)->toStdString();
  const std::string cachePath = getCachePath(directories)->toStdString();

  // SQLite caches this environment value during VFS initialization. Do not replace it on JS reload.
  static std::once_flag tempDirectoryOnce;
  static bool tempDirectoryConfigured = false;
  std::call_once(tempDirectoryOnce, [&] { tempDirectoryConfigured = setenv("SQLITE_TMPDIR", cachePath.c_str(), 1) == 0; });

  if (tempDirectoryConfigured) {
    HybridNitroSQLite::docPath = docPath;
  } else {
    throw std::runtime_error("Could not configure SQLite temporary directory");
  }
}

} // namespace margelo::nitro::rnnitrosqlite
