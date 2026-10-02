//
//  JSON.hpp
//  NitroModules
//
//  Created by Marc Rousavy on 02.10.26.
//

#pragma once

#include <string>

namespace margelo::nitro {
  
  /**
   * A JSON value is bridged via its string representation.
   * `JSON.parse(..)` will be used to convert this to JS.
   */
  struct JSON {
    std::string stringRepresentation;
  };
  
} // namespace margelo::nitro
