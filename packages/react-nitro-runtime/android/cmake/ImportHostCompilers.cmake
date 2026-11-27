add_executable(imported-hermesc IMPORTED)
set_target_properties(imported-hermesc PROPERTIES IMPORTED_LOCATION "${REACT_NITRO_HERMES_BIN}/hermesc")
add_executable(imported-shermes IMPORTED)
set_target_properties(imported-shermes PROPERTIES IMPORTED_LOCATION "${REACT_NITRO_HERMES_BIN}/shermes")
