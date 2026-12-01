add_executable(imported-hermesc IMPORTED)
set_target_properties(imported-hermesc PROPERTIES IMPORTED_LOCATION "${NITRO_UI_HERMES_BIN}/hermesc")
add_executable(imported-shermes IMPORTED)
set_target_properties(imported-shermes PROPERTIES IMPORTED_LOCATION "${NITRO_UI_HERMES_BIN}/shermes")
