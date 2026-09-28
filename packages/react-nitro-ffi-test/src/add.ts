"use strict";

// Compiled by shermes using shared TypeScript/Flow syntax, outside the app bundle.
(function () {
  const nativeAdd = $SHBuiltin.extern_c(
    { include: "FFIAdd.h" },
    function react_nitro_ffi_add(left: c_double, right: c_double): c_double {
      throw 0;
    },
  );

  function add(left: number, right: number): number {
    return nativeAdd(left, right);
  }

  globalThis.hermesFFI = { add };
})();
