#pragma once

#ifdef __cplusplus
extern "C" {
#endif

struct SHUnit;

/** Called by the app's generated Static Hermes unit before any JS runtime is created. */
void NitroUIRegisterStaticFramework(struct SHUnit* (*createUnit)(void));

#ifdef __cplusplus
}
#endif
