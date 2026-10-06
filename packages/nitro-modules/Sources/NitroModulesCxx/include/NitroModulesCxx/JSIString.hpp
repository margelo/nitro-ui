//
//  JSIString.hpp
//  NitroModules
//

#pragma once

#include <cstddef>
#include <cstdint>
#include <jsi/jsi.h>
#include <string_view>

namespace margelo::nitro {

namespace detail {

  // C++20 template arguments need an owning string literal; string_view is not a structural type.
  template <size_t N>
  struct StringLiteral {
    char data[N];

    constexpr StringLiteral(const char (&string)[N]) {
      for (size_t i = 0; i < N; ++i) {
        data[i] = string[i];
      }
    }

    constexpr std::string_view view() const {
      return std::string_view(data, N - 1);
    }
  };

  constexpr bool isAscii(std::string_view string) {
    for (char character : string) {
      if (static_cast<unsigned char>(character) >= 128) {
        return false;
      }
    }
    return true;
  }

} // namespace detail

/** Creates a JSI string from a literal, choosing ASCII or UTF-8 at compile time. */
template <detail::StringLiteral literal>
inline facebook::jsi::String createJSIString(facebook::jsi::Runtime& runtime) {
  constexpr std::string_view string = literal.view();
  if constexpr (detail::isAscii(string)) {
    return facebook::jsi::String::createFromAscii(runtime, string.data(), string.size());
  } else {
    return facebook::jsi::String::createFromUtf8(runtime, reinterpret_cast<const uint8_t*>(string.data()), string.size());
  }
}

} // namespace margelo::nitro
