#pragma once
#include "AndroidDispatcher.hpp"
#include <fastjni/fastjni.hpp>
#include <hermes/hermes.h>

namespace margelo::nitro::runtime {
namespace fj = margelo::fastjni;
using RuntimePeer = fj::JavaClass<"Lcom/margelo/reactnitro/runtime/JSRuntime$State;", fj::NativePeerClass>;

class AndroidRuntime final {
  class ConstructionKey {
    friend class AndroidRuntime;
    explicit ConstructionKey() noexcept = default;
  };

public:
  static void registerNatives(fj::Env& env);
  explicit AndroidRuntime(ConstructionKey);
  ~AndroidRuntime();

private:
  static fj::LocalRef<RuntimePeer::Native> create(fj::Env& env, fj::ClassRef<RuntimePeer> clazz);
  static void setDisplayScaleNative(fj::Env& env, fj::BorrowedRef<RuntimePeer::Native> owner, jlong handle, jdouble scale);
  static void setActiveNative(fj::Env& env, fj::BorrowedRef<RuntimePeer::Native> owner, jlong handle, jboolean active);
  static void handleMemoryPressureNative(fj::Env& env, fj::BorrowedRef<RuntimePeer::Native> owner, jlong handle);
  static fj::LocalRef<jstring> evaluateFileNative(fj::Env& env, fj::BorrowedRef<RuntimePeer::Native> owner, jlong handle,
                                                fj::BorrowedRef<jstring> path);
  std::u16string evaluateFile(const std::string& path);
  std::unique_ptr<facebook::hermes::HermesRuntime> _runtime;
  std::shared_ptr<AndroidDispatcher> _dispatcher;
};
} // namespace margelo::nitro::runtime

template <> struct margelo::fastjni::PeerTraits<margelo::nitro::runtime::RuntimePeer> {
  using State = margelo::nitro::runtime::AndroidRuntime;
};
