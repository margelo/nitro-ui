#pragma once

#ifdef __cplusplus
extern "C" {
#endif

struct SHUnit;

/**
 * Creates the compiled layout unit for Hermes to initialize and evaluate.
 */
struct SHUnit *sh_export_nitroLayout(void);

#ifdef __cplusplus
}
#endif
