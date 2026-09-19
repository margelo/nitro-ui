
#include "hermes/VM/static_h.h"

#include <stdlib.h>

#include <yoga/Yoga.h>
#include <ffigen_yoga_adapters.h>


static uint32_t unit_index;
static inline SHSymbolID* get_symbols(SHUnit *);
static inline SHWritePropertyCacheEntry* get_write_prop_cache(SHUnit *);
static inline SHReadPropertyCacheEntry* get_read_prop_cache(SHUnit *);
static inline SHPrivateNameCacheEntry* get_private_name_cache(SHUnit *);
static const SHSrcLoc s_source_locations[];
static SHNativeFuncInfo s_function_info_table[];
static SHLegacyValue _0_global(SHRuntime *shr);
static SHLegacyValue _1_call_0(SHRuntime *shr);
static SHLegacyValue _2_call_1(SHRuntime *shr);
static SHLegacyValue _3_call_2(SHRuntime *shr);
static SHLegacyValue _4_call_3(SHRuntime *shr);
static SHLegacyValue _5_call_4(SHRuntime *shr);
static SHLegacyValue _6_call_5(SHRuntime *shr);
static SHLegacyValue _7_call_6(SHRuntime *shr);
static SHLegacyValue _8_call_7(SHRuntime *shr);
static SHLegacyValue _9_call_8(SHRuntime *shr);
static SHLegacyValue _10_call_9(SHRuntime *shr);
static SHLegacyValue _11_call_10(SHRuntime *shr);
static SHLegacyValue _12_call_11(SHRuntime *shr);
static SHLegacyValue _13_call_12(SHRuntime *shr);
static SHLegacyValue _14_call_13(SHRuntime *shr);
// Generated/native.ts:3:1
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
  locals.t1 = _sh_ljs_try_get_by_id_rjs(shr,&locals.t0, get_symbols(shUnit)[22] /*globalThis*/, get_read_prop_cache(shUnit) + 0);
  locals.t0 = _sh_ljs_new_object_with_buffer(shr, shUnit, 0, 0);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _1_call_0, &s_function_info_table[1], shUnit);
  _sh_prstore_object(shr, &locals.t0, 0, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _2_call_1, &s_function_info_table[2], shUnit);
  _sh_prstore_object(shr, &locals.t0, 1, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _3_call_2, &s_function_info_table[3], shUnit);
  _sh_prstore_object(shr, &locals.t0, 2, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _4_call_3, &s_function_info_table[4], shUnit);
  _sh_prstore_object(shr, &locals.t0, 3, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _5_call_4, &s_function_info_table[5], shUnit);
  _sh_prstore_object(shr, &locals.t0, 4, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _6_call_5, &s_function_info_table[6], shUnit);
  _sh_prstore_object(shr, &locals.t0, 5, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _7_call_6, &s_function_info_table[7], shUnit);
  _sh_prstore_object(shr, &locals.t0, 6, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _8_call_7, &s_function_info_table[8], shUnit);
  _sh_prstore_object(shr, &locals.t0, 7, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _9_call_8, &s_function_info_table[9], shUnit);
  _sh_prstore_object(shr, &locals.t0, 8, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _10_call_9, &s_function_info_table[10], shUnit);
  _sh_prstore_object(shr, &locals.t0, 9, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _11_call_10, &s_function_info_table[11], shUnit);
  _sh_prstore_object(shr, &locals.t0, 10, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _12_call_11, &s_function_info_table[12], shUnit);
  _sh_prstore_object(shr, &locals.t0, 11, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _13_call_12, &s_function_info_table[13], shUnit);
  _sh_prstore_object(shr, &locals.t0, 12, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _14_call_13, &s_function_info_table[14], shUnit);
  _sh_prstore_object(shr, &locals.t0, 13, &locals.t2);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t1, get_symbols(shUnit)[23] /*yoga*/, &locals.t0, get_write_prop_cache(shUnit) + 0);
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:10:3
static SHLegacyValue _1_call_0(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();

L0:
  ;
  np0 = _sh_ljs_native_pointer_or_throw(shr, YGNodeNew());
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:18:3
static SHLegacyValue _2_call_1(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();

L0:
  ;
  np0 = _sh_ljs_param(frame, 1);
  YGNodeFreeRecursive(_sh_ljs_get_native_pointer(np0));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:26:3
static SHLegacyValue _3_call_2(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();
  SHLegacyValue np1 = _sh_ljs_undefined();
  SHLegacyValue np2 = _sh_ljs_undefined();

L0:
  ;
  np2 = _sh_ljs_param(frame, 3);
  np1 = _sh_ljs_param(frame, 2);
  np0 = _sh_ljs_param(frame, 1);
  YGNodeInsertChild(_sh_ljs_get_native_pointer(np0), _sh_ljs_get_native_pointer(np1), _sh_to_uint64_double_or_throw(shr, _sh_ljs_get_double(np2)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:34:3
static SHLegacyValue _4_call_3(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();

L0:
  ;
  np0 = _sh_ljs_param(frame, 1);
  np0 = _sh_ljs_double(_sh_to_double_uint64_or_throw(shr, YGNodeGetChildCount(_sh_ljs_get_native_pointer(np0))));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:42:3
static SHLegacyValue _5_call_4(SHRuntime *shr) {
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
  YGNodeStyleSetWidth(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:50:3
static SHLegacyValue _6_call_5(SHRuntime *shr) {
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
  YGNodeStyleSetHeight(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:58:3
static SHLegacyValue _7_call_6(SHRuntime *shr) {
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
  ffigen_yoga_YGNodeStyleSetFlexDirection(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:66:3
static SHLegacyValue _8_call_7(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();
  SHLegacyValue np1 = _sh_ljs_undefined();
  SHLegacyValue np2 = _sh_ljs_undefined();
  SHLegacyValue np3 = _sh_ljs_undefined();

L0:
  ;
  np3 = _sh_ljs_param(frame, 4);
  np2 = _sh_ljs_param(frame, 3);
  np1 = _sh_ljs_param(frame, 2);
  np0 = _sh_ljs_param(frame, 1);
  ffigen_yoga_YGNodeCalculateLayout(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1), (float)_sh_ljs_get_double(np2), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np3)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:74:3
static SHLegacyValue _9_call_8(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();

L0:
  ;
  np0 = _sh_ljs_param(frame, 1);
  np0 = _sh_ljs_untrusted_double(YGNodeLayoutGetWidth(_sh_ljs_get_native_pointer(np0)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:82:3
static SHLegacyValue _10_call_9(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();

L0:
  ;
  np0 = _sh_ljs_param(frame, 1);
  np0 = _sh_ljs_untrusted_double(YGNodeLayoutGetHeight(_sh_ljs_get_native_pointer(np0)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:90:3
static SHLegacyValue _11_call_10(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();

L0:
  ;
  np0 = _sh_ljs_param(frame, 1);
  np0 = _sh_ljs_untrusted_double(YGNodeLayoutGetLeft(_sh_ljs_get_native_pointer(np0)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:98:3
static SHLegacyValue _12_call_11(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();

L0:
  ;
  np0 = _sh_ljs_param(frame, 1);
  np0 = _sh_ljs_untrusted_double(YGNodeLayoutGetTop(_sh_ljs_get_native_pointer(np0)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:106:3
static SHLegacyValue _13_call_12(SHRuntime *shr) {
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
  np0 = _sh_ljs_param(frame, 2);
  np1 = _sh_ljs_double(0);
  if(_sh_ljs_get_bool(np0)) goto L1;
  goto L2;

L1:
  ;
  np1 = _sh_ljs_double(1);
  goto L2;
L2:
  ;
  // PhiInst
  np0 = _sh_ljs_param(frame, 1);
  YGNodeSetIsReferenceBaseline(_sh_ljs_get_native_pointer(np0), (bool)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:115:3
static SHLegacyValue _14_call_13(SHRuntime *shr) {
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
  np0 = _sh_ljs_param(frame, 1);
  np1 = _sh_ljs_double((double)(bool)YGNodeIsReferenceBaseline(_sh_ljs_get_native_pointer(np0)));
  np0 = _sh_ljs_double(0);
  np0 = _sh_ljs_bool(_sh_ljs_get_double(np1) != _sh_ljs_get_double(np0));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
static unsigned char s_literal_val_buffer[86] = {240,21,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,};
static unsigned char s_obj_key_buffer[44] = {208,21,0,0,1,0,2,0,3,0,4,0,5,0,6,0,7,0,8,0,9,0,10,0,11,0,12,0,13,0,14,0,15,0,16,0,17,0,18,0,19,0,20,0,};
static const SHShapeTableEntry s_obj_shape_table[] = {
  { .key_buffer_offset = 0, .num_props = 21 },
};

static const SHSrcLoc s_source_locations[] = {
  { .filename_idx = 21, .line = 0, .column = 0 },
};

static SHNativeFuncInfo s_function_info_table[] = {
  { .name_index = 24, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 25, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 26, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 27, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 28, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 29, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 30, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 31, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 32, .arg_count = 4, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 33, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 34, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 35, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 36, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 37, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 38, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
};
static const char s_ascii_pool[] = {
  'Y', 'G', 'N', 'o', 'd', 'e', 'N', 'e', 'w', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'F', 'r', 'e', 'e', 'R', 'e', 'c', 'u', 'r', 's', 'i', 'v', 'e', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'I', 'n', 's', 'e', 'r', 't', 'C', 'h', 'i', 'l', 'd', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'G', 'e', 't', 'C', 'h', 'i', 'l', 'd', 'C', 'o', 'u', 'n', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'W', 'i', 'd', 't', 'h', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'H', 'e', 'i', 'g', 'h', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'C', 'a', 'l', 'c', 'u', 'l', 'a', 't', 'e', 'L', 'a', 'y', 'o', 'u', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'W', 'i', 'd', 't', 'h', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'H', 'e', 'i', 'g', 'h', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'L', 'e', 'f', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'T', 'o', 'p', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 'e', 't', 'I', 's', 'R', 'e', 'f', 'e', 'r', 'e', 'n', 'c', 'e', 'B', 'a', 's', 'e', 'l', 'i', 'n', 'e', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'I', 's', 'R', 'e', 'f', 'e', 'r', 'e', 'n', 'c', 'e', 'B', 'a', 's', 'e', 'l', 'i', 'n', 'e', '\0',
  'Y', 'G', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'C', 'o', 'l', 'u', 'm', 'n', '\0',
  'Y', 'G', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'C', 'o', 'l', 'u', 'm', 'n', 'R', 'e', 'v', 'e', 'r', 's', 'e', '\0',
  'Y', 'G', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'R', 'o', 'w', '\0',
  'Y', 'G', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'R', 'o', 'w', 'R', 'e', 'v', 'e', 'r', 's', 'e', '\0',
  'Y', 'G', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'I', 'n', 'h', 'e', 'r', 'i', 't', '\0',
  'Y', 'G', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'L', 'T', 'R', '\0',
  'Y', 'G', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'R', 'T', 'L', '\0',
  '\0',
  'g', 'l', 'o', 'b', 'a', 'l', 'T', 'h', 'i', 's', '\0',
  'y', 'o', 'g', 'a', '\0',
  'g', 'l', 'o', 'b', 'a', 'l', '\0',
  'c', 'a', 'l', 'l', '_', '0', '\0',
  'c', 'a', 'l', 'l', '_', '1', '\0',
  'c', 'a', 'l', 'l', '_', '2', '\0',
  'c', 'a', 'l', 'l', '_', '3', '\0',
  'c', 'a', 'l', 'l', '_', '4', '\0',
  'c', 'a', 'l', 'l', '_', '5', '\0',
  'c', 'a', 'l', 'l', '_', '6', '\0',
  'c', 'a', 'l', 'l', '_', '7', '\0',
  'c', 'a', 'l', 'l', '_', '8', '\0',
  'c', 'a', 'l', 'l', '_', '9', '\0',
  'c', 'a', 'l', 'l', '_', '1', '0', '\0',
  'c', 'a', 'l', 'l', '_', '1', '1', '\0',
  'c', 'a', 'l', 'l', '_', '1', '2', '\0',
  'c', 'a', 'l', 'l', '_', '1', '3', '\0',
};
static const char16_t s_u16_pool[] = {
};
static const uint32_t s_strings[] = {0,9,2811728970,10,19,1353276296,30,17,781421224,48,19,779943180,68,19,2476209604,88,20,425657010,109,27,1359157166,137,21,4213081591,159,20,1644763108,180,21,348134991,202,19,2156871111,222,18,2114269519,241,28,2405108628,270,25,1569555548,296,21,1829559043,318,28,1221078259,347,18,3695874959,366,25,3122469146,392,18,1398179256,411,14,518187130,426,14,2508957191,441,0,0,442,10,4077459857,453,4,3840822292,458,6,615793799,465,6,3288097073,472,6,3288096192,479,6,3288095187,486,6,3288094178,493,6,3288093165,500,6,3288092060,507,6,3288091023,514,6,3288090046,521,6,3288089001,528,6,3288087640,535,7,3080834439,543,7,3080843638,551,7,3080844645,559,7,3080845652,};
#define CREATE_THIS_UNIT sh_export_yoga
struct UnitData {
  SHUnit unit;
  SHSymbolID symbol_data[39];
  SHWritePropertyCacheEntry write_prop_cache_data[1];
  SHReadPropertyCacheEntry read_prop_cache_data[1];
  SHPrivateNameCacheEntry private_name_cache_data[0];
  SHCompressedPointer object_literal_class_cache[1];
};
SHUnit *CREATE_THIS_UNIT(void) {
  struct UnitData *unit_data = calloc(sizeof(struct UnitData), 1);
  *unit_data = (struct UnitData){.unit = {.index = &unit_index,.num_symbols =39, .num_write_prop_cache_entries = 1, .num_read_prop_cache_entries = 1, .ascii_pool = s_ascii_pool, .u16_pool = s_u16_pool,.strings = s_strings, .symbols = unit_data->symbol_data,.write_prop_cache = unit_data->write_prop_cache_data,.read_prop_cache = unit_data->read_prop_cache_data, .private_name_cache = unit_data->private_name_cache_data, .obj_key_buffer = s_obj_key_buffer, .obj_key_buffer_size = 44, .literal_val_buffer = s_literal_val_buffer, .literal_val_buffer_size = 86, .obj_shape_table = s_obj_shape_table, .obj_shape_table_count = 1, .object_literal_class_cache = unit_data->object_literal_class_cache, .source_locations = s_source_locations, .source_locations_size = 1, .unit_main = _0_global, .unit_main_info = &s_function_info_table[0], .unit_name = "sh_compiled" }};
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
