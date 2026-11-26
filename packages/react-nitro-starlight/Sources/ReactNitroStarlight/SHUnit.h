#pragma once

#ifdef __cplusplus
extern "C" {
#endif

struct SHUnit;

/**
 * Creates the compiled Starlight unit for Hermes to initialize and evaluate.
 */
struct SHUnit *sh_export_starlight(void);

#ifdef __cplusplus
}
#endif
