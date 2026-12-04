#include <NitroUICore/HybridLogger.hpp>
#include <android/log.h>

namespace margelo::nitro::core {
void HybridLogger::debug(const std::string& message) {
  __android_log_write(ANDROID_LOG_DEBUG, "NitroUI", message.c_str());
}
void HybridLogger::info(const std::string& message) {
  __android_log_write(ANDROID_LOG_INFO, "NitroUI", message.c_str());
}
void HybridLogger::warn(const std::string& message) {
  __android_log_write(ANDROID_LOG_WARN, "NitroUI", message.c_str());
}
void HybridLogger::error(const std::string& message) {
  __android_log_write(ANDROID_LOG_ERROR, "NitroUI", message.c_str());
}
} // namespace margelo::nitro::core
