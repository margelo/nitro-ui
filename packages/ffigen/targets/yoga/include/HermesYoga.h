#pragma once

#ifdef __cplusplus
extern "C" {
#endif

struct SHUnit;

/**
 * Pointer to the function that returns the yoga shermes C unit.
 */
struct SHUnit *sh_export_yoga(void);

#ifdef __cplusplus
}
#endif
