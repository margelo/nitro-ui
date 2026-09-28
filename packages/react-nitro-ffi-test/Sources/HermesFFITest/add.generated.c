
#include "hermes/VM/static_h.h"

#include <stdlib.h>

#include <FFIAdd.h>


static uint32_t unit_index;
static inline SHSymbolID* get_symbols(SHUnit *);
static inline SHWritePropertyCacheEntry* get_write_prop_cache(SHUnit *);
static inline SHReadPropertyCacheEntry* get_read_prop_cache(SHUnit *);
static inline SHPrivateNameCacheEntry* get_private_name_cache(SHUnit *);
static const SHSrcLoc s_source_locations[];
static SHNativeFuncInfo s_function_info_table[];
static SHLegacyValue _0_global(SHRuntime *shr);
static SHLegacyValue _1_add(SHRuntime *shr);
// src/add.ts:1:1
static SHLegacyValue _0_global(SHRuntime *shr) {
  _SH_MODEL();
  struct {
    SHLocals head;
    SHLegacyValue t0;
    SHLegacyValue t1;
    SHLegacyValue t2;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =3;
  SHUnit *shUnit = shr->units[unit_index];
  locals.t0 = _sh_ljs_undefined();
  locals.t1 = _sh_ljs_undefined();
  locals.t2 = _sh_ljs_undefined();
  SHLegacyValue np0 = _sh_ljs_undefined();

L0:
  ;
  locals.t0 = _sh_ljs_get_global_object(shr);
  locals.t1 = _sh_ljs_try_get_by_id_rjs(shr,&locals.t0, get_symbols(shUnit)[2] /*globalThis*/, get_read_prop_cache(shUnit) + 0);
  locals.t0 = _sh_ljs_new_object_with_buffer(shr, shUnit, 0, 0);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _1_add, &s_function_info_table[1], shUnit);
  _sh_prstore_object(shr, &locals.t0, 0, &locals.t2);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t1, get_symbols(shUnit)[3] /*hermesFFI*/, &locals.t0, get_write_prop_cache(shUnit) + 0);
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// src/add.ts:12:3
static SHLegacyValue _1_add(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();
  SHLegacyValue np1 = _sh_ljs_undefined();

L0:
  ;
  np1 = _sh_ljs_param(frame, 2);
  np0 = _sh_ljs_param(frame, 1);
  np0 = _sh_ljs_untrusted_double(react_nitro_ffi_add(_sh_ljs_get_double(np0), _sh_ljs_get_double(np1)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
static unsigned char s_literal_val_buffer[5] = {113,0,0,0,0,};
static unsigned char s_obj_key_buffer[3] = {81,0,0,};
static const SHShapeTableEntry s_obj_shape_table[] = {
  { .key_buffer_offset = 0, .num_props = 1 },
};

static const SHSrcLoc s_source_locations[] = {
  { .filename_idx = 1, .line = 0, .column = 0 },
};

static SHNativeFuncInfo s_function_info_table[] = {
  { .name_index = 4, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 0, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
};
static const char s_ascii_pool[] = {
  'a', 'd', 'd', '\0',
  '\0',
  'g', 'l', 'o', 'b', 'a', 'l', 'T', 'h', 'i', 's', '\0',
  'h', 'e', 'r', 'm', 'e', 's', 'F', 'F', 'I', '\0',
  'g', 'l', 'o', 'b', 'a', 'l', '\0',
};
static const char16_t s_u16_pool[] = {
};
static const uint32_t s_strings[] = {0,3,1492819387,4,0,0,5,10,4077459857,16,9,2504851549,26,6,615793799,};
#define CREATE_THIS_UNIT sh_export_react_nitro_ffi_test
struct UnitData {
  SHUnit unit;
  SHSymbolID symbol_data[5];
  SHWritePropertyCacheEntry write_prop_cache_data[1];
  SHReadPropertyCacheEntry read_prop_cache_data[1];
  SHPrivateNameCacheEntry private_name_cache_data[0];
  SHCompressedPointer object_literal_class_cache[1];
};
SHUnit *CREATE_THIS_UNIT(void) {
  struct UnitData *unit_data = calloc(sizeof(struct UnitData), 1);
  *unit_data = (struct UnitData){.unit = {.index = &unit_index,.num_symbols =5, .num_write_prop_cache_entries = 1, .num_read_prop_cache_entries = 1, .ascii_pool = s_ascii_pool, .u16_pool = s_u16_pool,.strings = s_strings, .symbols = unit_data->symbol_data,.write_prop_cache = unit_data->write_prop_cache_data,.read_prop_cache = unit_data->read_prop_cache_data, .private_name_cache = unit_data->private_name_cache_data, .obj_key_buffer = s_obj_key_buffer, .obj_key_buffer_size = 3, .literal_val_buffer = s_literal_val_buffer, .literal_val_buffer_size = 5, .obj_shape_table = s_obj_shape_table, .obj_shape_table_count = 1, .object_literal_class_cache = unit_data->object_literal_class_cache, .source_locations = s_source_locations, .source_locations_size = 1, .unit_main = _0_global, .unit_main_info = &s_function_info_table[0], .unit_name = "sh_compiled" }};
  return (SHUnit *)unit_data;
}

SHSymbolID *get_symbols(SHUnit *unit) {
  return ((struct UnitData *)unit)->symbol_data;
}

SHWritePropertyCacheEntry *get_write_prop_cache(SHUnit *unit) {
  return ((struct UnitData *)unit)->write_prop_cache_data;
}
SHReadPropertyCacheEntry *get_read_prop_cache(SHUnit *unit) {
  return ((struct UnitData *)unit)->read_prop_cache_data;
}
SHPrivateNameCacheEntry *get_private_name_cache(SHUnit *unit) {
  return ((struct UnitData *)unit)->private_name_cache_data;
}
