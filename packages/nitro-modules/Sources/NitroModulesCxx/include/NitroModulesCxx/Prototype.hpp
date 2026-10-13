//
//  Prototype.hpp
//  NitroModules
//
//  Created by Marc Rousavy on 07.08.24.
//

#pragma once

#include <NitroModulesCxx/HybridFunction.hpp>
#include <memory>
#include <optional>
#include <string>
#include <typeindex>
#include <unordered_map>

namespace margelo::nitro {

using namespace facebook;

/**
 * Represents a Prototype's native C++ type ID.
 * This can be used to identify a prototype against a C++ instance,
 * or used as a cache-key.
 */
using NativeInstanceId = std::type_index;

struct PrototypeObjects;

/**
 * Represents a JS `Prototype`'s structure.
 * Every prototype has a related C++ type ID (`instanceTypeId`).
 * Prototypes can be sub-classes, in which case they have a `base` prototype.
 * Each prototype has a list of methods, and properties (getters + setters).
 *
 * By using this `Prototype` structure, we can create JS objects that act
 * as prototypes for `HybridObject`s.
 *
 * While a `Prototype` actually holds all the methods, a `HybridObject` only
 * contains state and memory.
 * This way the JS VM doesn't need to re-create methods for each `HybridObject`,
 * they are only initialized once on the shared `Prototype`.
 */
struct Prototype final {
private:
  std::string _name;
  NativeInstanceId _instanceTypeId;
  // Retain the base descriptor even when it was created outside a static provider.
  std::shared_ptr<const Prototype> _base;
  std::unordered_map<std::string, HybridFunction> _methods;
  std::unordered_map<std::string, HybridFunction> _getters;
  std::unordered_map<std::string, HybridFunction> _setters;
  std::optional<HybridFunction> _constructor;
  std::unordered_map<std::string, HybridFunction> _staticMethods;

private:
  Prototype(std::string name, const NativeInstanceId& typeId, const std::shared_ptr<const Prototype>& base)
      : _name(std::move(name)), _instanceTypeId(typeId), _base(base) {}

  const PrototypeObjects& getOrCreateObjects(jsi::Runtime& runtime) const;

public:
  // Descriptors own potentially large member maps. Share their immutable pointer instead.
  Prototype(const Prototype&) = delete;
  Prototype(Prototype&&) = delete;
  Prototype& operator=(const Prototype&) = delete;
  Prototype& operator=(Prototype&&) = delete;

  /** Build a descriptor, then publish it as immutable metadata shared by all instances. */
  template <typename T, typename Initializer>
  static std::shared_ptr<const Prototype> create(std::string name, const std::shared_ptr<const Prototype>& base, Initializer&& initialize) {
    auto prototype = std::shared_ptr<Prototype>(new Prototype(std::move(name), typeid(T), base));
    initialize(*prototype);
    return prototype;
  }

  /** Materialize this type's JavaScript prototype as the Value expected by Object::create, cached per Runtime. */
  jsi::Value getObject(jsi::Runtime& runtime) const;

  /** Return this type's constructor function, including its static methods. */
  jsi::Function getConstructor(jsi::Runtime& runtime) const;

  inline const std::string& getName() const noexcept {
    return _name;
  }

  inline bool hasBase() const noexcept {
    return _base != nullptr;
  }
  inline const std::shared_ptr<const Prototype>& getBase() const noexcept {
    return _base;
  }
  inline const NativeInstanceId& getNativeInstanceId() const noexcept {
    return _instanceTypeId;
  }
  inline const std::unordered_map<std::string, HybridFunction>& getMethods() const noexcept {
    return _methods;
  }
  inline const std::unordered_map<std::string, HybridFunction>& getGetters() const noexcept {
    return _getters;
  }
  inline const std::unordered_map<std::string, HybridFunction>& getSetters() const noexcept {
    return _setters;
  }

public:
  /** Register the native factory used by JavaScript's new operator. */
  template <typename ReturnType, typename... Args>
  void registerHybridConstructor(ReturnType (*NON_NULL constructor)(Args...)) {
    _constructor = HybridFunction::createStaticHybridFunction(_name, constructor);
  }

  /** Register a native function on this type's JavaScript constructor. */
  template <typename ReturnType, typename... Args>
  void registerHybridStaticMethod(std::string name, ReturnType (*NON_NULL method)(Args...)) {
    _staticMethods.emplace(name, HybridFunction::createStaticHybridFunction(name, method));
  }

  /**
   * Registers the given C++ method as a property getter that can be called from JS, through the object's Prototype.
   * Example:
   * ```cpp
   * registerHybridGetter("foo", &MyObject::getFoo);
   * ```
   */
  template <typename Derived, typename ReturnType>
    requires(std::is_void_v<ReturnType> || JSIEncodable<ReturnType>)
  inline void registerHybridGetter(std::string name, InstanceMethod<Derived, ReturnType> method) {
    if (_getters.contains(name)) [[unlikely]] {
      throw std::runtime_error("Cannot add Hybrid Property Getter \"" + name + "\" - a getter with that name already exists!");
    }
    if (_methods.contains(name)) [[unlikely]] {
      throw std::runtime_error("Cannot add Hybrid Property Getter \"" + name + "\" - a method with that name already exists!");
    }

    _getters.emplace(name, HybridFunction::createHybridFunction(name, method, FunctionKind::GETTER));
  }

  /**
   * Registers the given C++ method as a property setter that can be called from JS, through the object's Prototype.
   * Example:
   * ```cpp
   * registerHybridSetter("foo", &MyObject::setFoo);
   * ```
   */
  template <typename Derived, typename ValueType>
    requires JSIDecodable<std::decay_t<ValueType>>
  inline void registerHybridSetter(std::string name, InstanceMethod<Derived, void, ValueType> method) {
    if (_setters.contains(name)) [[unlikely]] {
      throw std::runtime_error("Cannot add Hybrid Property Setter \"" + name + "\" - a setter with that name already exists!");
    }
    if (_methods.contains(name)) [[unlikely]] {
      throw std::runtime_error("Cannot add Hybrid Property Setter \"" + name + "\" - a method with that name already exists!");
    }

    _setters.emplace(name, HybridFunction::createHybridFunction(name, method, FunctionKind::SETTER));
  }

  /**
   * Registers the given C++ method as a Hybrid Method that can be called from JS, through the object's Prototype.
   * Example:
   * ```cpp
   * registerHybridMethod("sayHello", &MyObject::sayHello);
   * ```
   */
  template <typename Derived, typename ReturnType, typename... Args>
    requires((JSIDecodable<std::decay_t<Args>> && ...) && (std::is_void_v<ReturnType> || JSIEncodable<ReturnType>))
  inline void registerHybridMethod(std::string name, InstanceMethod<Derived, ReturnType, Args...> method) {
    if (_getters.contains(name) || _setters.contains(name)) [[unlikely]] {
      throw std::runtime_error("Cannot add Hybrid Method \"" + name + "\" - a property with that name already exists!");
    }
    if (_methods.contains(name)) [[unlikely]] {
      throw std::runtime_error("Cannot add Hybrid Method \"" + name + "\" - a method with that name already exists!");
    }

    _methods.emplace(name, HybridFunction::createHybridFunction(name, method, FunctionKind::METHOD));
  }

  /**
   * Registers the given raw JSI C++ method as a Hybrid Method that can be called from JS, through the object's Prototype.
   * Example:
   * ```cpp
   * registerRawHybridMethod("sayHello", &MyObject::sayHello);
   * ```
   */
  template <typename Derived>
  inline void registerRawHybridMethod(std::string name, size_t expectedArgumentsCount, RawInstanceMethod<Derived> method) {
    if (_getters.contains(name) || _setters.contains(name)) [[unlikely]] {
      throw std::runtime_error("Cannot add Hybrid Method \"" + name + "\" - a property with that name already exists!");
    }
    if (_methods.contains(name)) [[unlikely]] {
      throw std::runtime_error("Cannot add Hybrid Method \"" + name + "\" - a method with that name already exists!");
    }

    _methods.emplace(name, HybridFunction::createRawHybridFunction(name, expectedArgumentsCount, method));
  }
};

} // namespace margelo::nitro
