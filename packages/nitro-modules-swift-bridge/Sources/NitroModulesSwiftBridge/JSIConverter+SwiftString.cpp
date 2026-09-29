//
//  JSIConverter+SwiftString.cpp
//  NitroModules
//
//  Created by Marc Rousavy on 29.09.26.
//

#include <NitroModulesSwiftBridge/JSIConverter+SwiftString.hpp>

// TODO: Remove AnyMapUtils import once we migrated it over to this package for direct Swift bindings
#include <NitroModulesAppleCxx/AnyMapUtils.hpp>
#include <NitroModulesAppleCxx/StringBufferConsumer.hpp>

// The generated header references SharedAnyMap, declared above.
#include "NitroModulesAppleSwift-Swift.h"

#include <exception>
#include <jsi/hermes-interfaces.h>
#include <optional>

namespace margelo::nitro {

swift::String JSIConverter<swift::String>::fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
  jsi::String string = value.asString(runtime);
  swift::String result = swift::String::init();
  uint16_t pendingHighSurrogate = 0;
  auto callback = [&](bool ascii, const void* data, size_t count) {
    if (count == 0) {
      return;
    }
    const auto* units = static_cast<const char16_t*>(data);
    if (pendingHighSurrogate != 0) {
      uint16_t pair[] = {pendingHighSurrogate, 0};
      size_t pairSize = 1;
      if (!ascii && units[0] >= 0xDC00 && units[0] <= 0xDFFF) {
        pair[1] = units[0];
        pairSize = 2;
        ++units;
        --count;
      }
      NitroModulesAppleSwift::StringUtils::appendUTF16(result, pair, pairSize);
      pendingHighSurrogate = 0;
    }
    if (ascii) {
      NitroModulesAppleSwift::StringUtils::appendASCII(result, static_cast<const uint8_t*>(data), count);
    } else {
      // A surrogate pair can straddle two JSI callbacks. Decode it together.
      if (count != 0 && units[count - 1] >= 0xD800 && units[count - 1] <= 0xDBFF) {
        pendingHighSurrogate = units[--count];
      }
      if (count != 0) {
        NitroModulesAppleSwift::StringUtils::appendUTF16(result, reinterpret_cast<const uint16_t*>(units), count);
      }
    }
  };
  string.getStringData(runtime, callback);
  if (pendingHighSurrogate != 0) {
    NitroModulesAppleSwift::StringUtils::appendUTF16(result, &pendingHighSurrogate, 1);
  }
  return result;
}

jsi::String JSIConverter<swift::String>::toJSI(jsi::Runtime& runtime, const swift::String& value) {
  struct Context {
    jsi::Runtime& runtime;
    std::optional<jsi::String> result;
    std::exception_ptr error;
    std::optional<bool> supportsUTF16;
  } context{runtime, std::nullopt, nullptr, std::nullopt};
  StringBufferConsumer consumer(
      &context,
      [](void* raw, const void* data, size_t count, StringEncoding encoding) noexcept {
        auto& ctx = *static_cast<Context*>(raw);
        if (ctx.error)
          return;
        // C++ exceptions must not unwind through Swift's borrowed-buffer scope.
        try {
          if (count == 0) {
            ctx.result.emplace(jsi::String::createFromAscii(ctx.runtime, "", 0));
          } else if (encoding == StringEncoding::ascii) {
            ctx.result.emplace(jsi::String::createFromAscii(ctx.runtime, static_cast<const char*>(data), count));
          } else if (encoding == StringEncoding::utf16) {
            ctx.result.emplace(jsi::String::createFromUtf16(ctx.runtime, static_cast<const char16_t*>(data), count));
          } else {
            ctx.result.emplace(jsi::String::createFromUtf8(ctx.runtime, static_cast<const uint8_t*>(data), count));
          }
        } catch (...) {
          ctx.error = std::current_exception();
        }
      },
      [](void* raw) noexcept {
        auto& ctx = *static_cast<Context*>(raw);
        if (!ctx.supportsUTF16.has_value()) {
          try {
            auto* hermes = ctx.runtime.castInterface(facebook::hermes::IHermes::uuid);
            // Only the actual Hermes runtime qualifies. A decorator can inherit
            // JSI's eval-based UTF-16 fallback while forwarding Hermes interfaces.
            // dynamic_cast<void*> compares complete objects without RTTI type lookup.
            ctx.supportsUTF16 = hermes != nullptr && dynamic_cast<void*>(hermes) == dynamic_cast<void*>(&ctx.runtime);
          } catch (...) {
            ctx.error = std::current_exception();
            ctx.supportsUTF16 = false;
          }
        }
        return *ctx.supportsUTF16;
      });
  NitroModulesAppleSwift::StringUtils::withJSIStringData(value, consumer);
  if (context.error) {
    std::rethrow_exception(context.error);
  }
  return std::move(context.result.value());
}

bool JSIConverter<swift::String>::canConvert(jsi::Runtime&, const jsi::Value& value) {
  return value.isString();
}

} // namespace margelo::nitro
