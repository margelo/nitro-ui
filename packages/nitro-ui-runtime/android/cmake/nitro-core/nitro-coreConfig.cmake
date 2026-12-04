if(NOT TARGET nitro-core::NitroModules)
  message(FATAL_ERROR "Add the bare NitroModules target before generated bindings")
endif()
