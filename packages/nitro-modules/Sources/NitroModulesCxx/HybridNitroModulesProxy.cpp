//
//  HybridNitroModulesProxy.hpp
//  NitroModules
//
//  Created by Marc Rousavy on 05.10.24
//

#include <NitroModulesCxx/HybridNitroModulesProxy.hpp>
#include <NitroModulesCxx/HybridPrototypeRegistry.hpp>
#include <NitroModulesCxx/JSIConverter.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>

namespace margelo::nitro {

const std::shared_ptr<const Prototype>& HybridNitroModulesProxy::HybridPrototype::get() {
  static const auto prototype = Prototype::create<HybridNitroModulesProxy>(
    TAG,
    HybridObject::HybridPrototype::get(),
    [](Prototype& prototype) {
      prototype.registerRawHybridMethod("getHybridClass", 1, &HybridNitroModulesProxy::getHybridClass);
      prototype.registerHybridMethod("hasHybridObject", &HybridNitroModulesProxy::hasHybridObject);
      prototype.registerRawHybridMethod("isHybridObject", 1, &HybridNitroModulesProxy::isHybridObject);
      prototype.registerHybridMethod("getAllHybridObjectNames", &HybridNitroModulesProxy::getAllHybridObjectNames);

      prototype.registerHybridMethod("box", &HybridNitroModulesProxy::box);
      prototype.registerHybridMethod("updateMemorySize", &HybridNitroModulesProxy::updateMemorySize);

      prototype.registerHybridMethod("createNativeArrayBuffer", &HybridNitroModulesProxy::createNativeArrayBuffer);
      prototype.registerRawHybridMethod("hasNativeState", 1, &HybridNitroModulesProxy::hasNativeState);

      prototype.registerHybridGetter("buildType", &HybridNitroModulesProxy::getBuildType);
      prototype.registerHybridGetter("version", &HybridNitroModulesProxy::getVersion);

      prototype.registerHybridMethod("debug_getTotalAllocatedHybridObjects", &HybridNitroModulesProxy::debug_getTotalAllocatedHybridObjects);
    }
  );
  return prototype;
}

// Hybrid Object Registry
jsi::Value HybridNitroModulesProxy::getHybridClass(jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* args, size_t count) {
  if (count != 1 || !args[0].isString()) {
    throw jsi::JSError(runtime, "NitroModules.getHybridClass(name) expects one string argument.");
  }
  return HybridPrototypeRegistry::getHybridClass(runtime, args[0].getString(runtime).utf8(runtime));
}

bool HybridNitroModulesProxy::hasHybridObject(const std::string& name) {
  return HybridPrototypeRegistry::hasHybridObject(name);
}

std::vector<std::string> HybridNitroModulesProxy::getAllHybridObjectNames() {
  return HybridPrototypeRegistry::getAllHybridObjectNames();
}

// Helpers
std::shared_ptr<BoxedHybridObject> HybridNitroModulesProxy::box(const std::shared_ptr<HybridObject>& hybridObject) {
  return std::make_shared<BoxedHybridObject>(hybridObject);
}

jsi::Value HybridNitroModulesProxy::hasNativeState(jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* args, size_t size) {
  if (size != 1 || !args[0].isObject()) {
    return false;
  }
  return args[0].getObject(runtime).hasNativeState(runtime);
}

jsi::Value HybridNitroModulesProxy::isHybridObject(jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* args, size_t size) {
  if (size != 1 || !args[0].isObject()) {
    return false;
  }
  jsi::Object object = args[0].getObject(runtime);
  if (!object.hasNativeState(runtime)) {
    return false;
  }
  std::shared_ptr<jsi::NativeState> nativeState = object.getNativeState(runtime);
  std::shared_ptr<HybridObject> maybeHybridObject = std::dynamic_pointer_cast<HybridObject>(nativeState);
  bool isHybrid = maybeHybridObject != nullptr;
  return jsi::Value(isHybrid);
}

std::shared_ptr<HybridObject> HybridNitroModulesProxy::updateMemorySize(const std::shared_ptr<HybridObject>& hybridObject) {
  // If a hybridObject goes from Native -> JS, it will update its memory size internally (in `HybridObject::toObject(..)`).
  // This is all that function does.
  return hybridObject;
}

ArrayBuffer HybridNitroModulesProxy::createNativeArrayBuffer(double size) {
  return ArrayBuffer::allocate(static_cast<size_t>(size));
}

// Build Info
std::string HybridNitroModulesProxy::getBuildType() {
#ifdef NITRO_DEBUG
  return "debug";
#else
  return "release";
#endif
}

std::string HybridNitroModulesProxy::getVersion() {
  return NITRO_VERSION;
}

// Allocation tests
static std::atomic_size_t _hybridObjectInstancesCount{0};
double HybridNitroModulesProxy::debug_getTotalAllocatedHybridObjects() {
  size_t count = _hybridObjectInstancesCount.load(std::memory_order_relaxed);
  return static_cast<double>(count);
}

void HybridNitroModulesProxy::debug_notifyHybridObjectAllocated() {
  _hybridObjectInstancesCount.fetch_add(1, std::memory_order_relaxed);
}

void HybridNitroModulesProxy::debug_notifyHybridObjectDeallocated() {
  _hybridObjectInstancesCount.fetch_sub(1, std::memory_order_relaxed);
}

} // namespace margelo::nitro
