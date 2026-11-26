#pragma once

#include "HybridNitroSQLiteOnLoadSpec.hpp"

namespace margelo::nitro::rnnitrosqlite {

/** Platform setup that runs when JavaScript loads the package. Android sets its database and temporary directories here. */
class HybridNitroSQLiteOnLoad final : public HybridNitroSQLiteOnLoadSpec {
public:
  static void init();
};

} // namespace margelo::nitro::rnnitrosqlite
