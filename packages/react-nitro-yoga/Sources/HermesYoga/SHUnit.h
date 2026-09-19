#pragma once

#ifdef __cplusplus
extern "C" {
#endif

struct SHUnit;

/**
 * Creates the compiled Yoga unit for Hermes to initialize and evaluate.
 */
struct SHUnit *sh_export_yoga(void);

#ifdef __cplusplus
}
#endif
