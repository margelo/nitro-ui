
#include "hermes/VM/static_h.h"

#include <stdlib.h>

#include <starlight/Layout.h>
#include <ffigen_starlight_adapters.h>


static uint32_t unit_index;
static inline SHSymbolID* get_symbols(SHUnit *);
static inline SHWritePropertyCacheEntry* get_write_prop_cache(SHUnit *);
static inline SHReadPropertyCacheEntry* get_read_prop_cache(SHUnit *);
static inline SHPrivateNameCacheEntry* get_private_name_cache(SHUnit *);
static const SHSrcLoc s_source_locations[];
static SHNativeFuncInfo s_function_info_table[];
static SHLegacyValue _0_global(SHRuntime *shr);
static SHLegacyValue _1_Array(SHRuntime *shr);
static SHLegacyValue _2_Array_1_(SHRuntime *shr);
static SHLegacyValue _3_Array_2_(SHRuntime *shr);
static SHLegacyValue _4_Symbol(SHRuntime *shr);
static SHLegacyValue _5_Object(SHRuntime *shr);
static SHLegacyValue _6_call_0(SHRuntime *shr);
static SHLegacyValue _7_call_1(SHRuntime *shr);
static SHLegacyValue _8_call_2(SHRuntime *shr);
static SHLegacyValue _9_call_3(SHRuntime *shr);
static SHLegacyValue _10_call_4(SHRuntime *shr);
static SHLegacyValue _11_call_5(SHRuntime *shr);
static SHLegacyValue _12_call_6(SHRuntime *shr);
static SHLegacyValue _13_call_7(SHRuntime *shr);
static SHLegacyValue _14_call_8(SHRuntime *shr);
static SHLegacyValue _15_call_9(SHRuntime *shr);
static SHLegacyValue _16_call_10(SHRuntime *shr);
static SHLegacyValue _17_call_11(SHRuntime *shr);
static SHLegacyValue _18_call_12(SHRuntime *shr);
static SHLegacyValue _19_call_13(SHRuntime *shr);
static SHLegacyValue _20_call_14(SHRuntime *shr);
static SHLegacyValue _21_call_15(SHRuntime *shr);
static SHLegacyValue _22_call_16(SHRuntime *shr);
static SHLegacyValue _23_call_17(SHRuntime *shr);
static SHLegacyValue _24_call_18(SHRuntime *shr);
static SHLegacyValue _25_call_19(SHRuntime *shr);
static SHLegacyValue _26_call_20(SHRuntime *shr);
static SHLegacyValue _27_call_21(SHRuntime *shr);
static SHLegacyValue _28_call_22(SHRuntime *shr);
static SHLegacyValue _29_call_23(SHRuntime *shr);
static SHLegacyValue _30_call_24(SHRuntime *shr);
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
  np0 = _sh_ljs_null();
  locals.t1 = _sh_ljs_new_object_with_parent(shr, shUnit, &np0, 1);
  locals.t0 = _sh_ljs_create_closure(shr, NULL, _1_Array, &s_function_info_table[1], shUnit);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[48] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 0);
  locals.t1 = _sh_ljs_new_object_with_parent(shr, shUnit, &np0, 1);
  locals.t0 = _sh_ljs_create_closure(shr, NULL, _2_Array_1_, &s_function_info_table[2], shUnit);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[48] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 1);
  locals.t1 = _sh_ljs_new_object_with_parent(shr, shUnit, &np0, 1);
  locals.t0 = _sh_ljs_create_closure(shr, NULL, _3_Array_2_, &s_function_info_table[3], shUnit);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[48] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 2);
  locals.t1 = _sh_ljs_new_object_with_parent(shr, shUnit, &np0, 1);
  locals.t0 = _sh_ljs_create_closure(shr, NULL, _4_Symbol, &s_function_info_table[4], shUnit);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[48] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 3);
  locals.t1 = _sh_ljs_new_object_with_parent(shr, shUnit, &np0, 1);
  locals.t0 = _sh_ljs_create_closure(shr, NULL, _5_Object, &s_function_info_table[5], shUnit);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[48] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 4);
  locals.t0 = _sh_ljs_get_global_object(shr);
  locals.t1 = _sh_ljs_try_get_by_id_rjs(shr,&locals.t0, get_symbols(shUnit)[49] /*globalThis*/, get_read_prop_cache(shUnit) + 0);
  locals.t0 = _sh_ljs_new_object_with_buffer(shr, shUnit, 2, 0);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _6_call_0, &s_function_info_table[6], shUnit);
  _sh_prstore_object(shr, &locals.t0, 0, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _7_call_1, &s_function_info_table[7], shUnit);
  _sh_prstore_object(shr, &locals.t0, 1, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _8_call_2, &s_function_info_table[8], shUnit);
  _sh_prstore_object(shr, &locals.t0, 2, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _9_call_3, &s_function_info_table[9], shUnit);
  _sh_prstore_object(shr, &locals.t0, 3, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _10_call_4, &s_function_info_table[10], shUnit);
  _sh_prstore_object(shr, &locals.t0, 4, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _11_call_5, &s_function_info_table[11], shUnit);
  _sh_prstore_object(shr, &locals.t0, 5, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _12_call_6, &s_function_info_table[12], shUnit);
  _sh_prstore_object(shr, &locals.t0, 6, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _13_call_7, &s_function_info_table[13], shUnit);
  _sh_prstore_object(shr, &locals.t0, 7, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _14_call_8, &s_function_info_table[14], shUnit);
  _sh_prstore_object(shr, &locals.t0, 8, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _15_call_9, &s_function_info_table[15], shUnit);
  _sh_prstore_object(shr, &locals.t0, 9, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _16_call_10, &s_function_info_table[16], shUnit);
  _sh_prstore_object(shr, &locals.t0, 10, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _17_call_11, &s_function_info_table[17], shUnit);
  _sh_prstore_object(shr, &locals.t0, 11, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _18_call_12, &s_function_info_table[18], shUnit);
  _sh_prstore_object(shr, &locals.t0, 12, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _19_call_13, &s_function_info_table[19], shUnit);
  _sh_prstore_object(shr, &locals.t0, 13, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _20_call_14, &s_function_info_table[20], shUnit);
  _sh_prstore_object(shr, &locals.t0, 14, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _21_call_15, &s_function_info_table[21], shUnit);
  _sh_prstore_object(shr, &locals.t0, 15, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _22_call_16, &s_function_info_table[22], shUnit);
  _sh_prstore_object(shr, &locals.t0, 16, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _23_call_17, &s_function_info_table[23], shUnit);
  _sh_prstore_object(shr, &locals.t0, 17, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _24_call_18, &s_function_info_table[24], shUnit);
  _sh_prstore_object(shr, &locals.t0, 18, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _25_call_19, &s_function_info_table[25], shUnit);
  _sh_prstore_object(shr, &locals.t0, 19, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _26_call_20, &s_function_info_table[26], shUnit);
  _sh_prstore_object(shr, &locals.t0, 20, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _27_call_21, &s_function_info_table[27], shUnit);
  _sh_prstore_object(shr, &locals.t0, 21, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _28_call_22, &s_function_info_table[28], shUnit);
  _sh_prstore_object(shr, &locals.t0, 22, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _29_call_23, &s_function_info_table[29], shUnit);
  _sh_prstore_object(shr, &locals.t0, 23, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _30_call_24, &s_function_info_table[30], shUnit);
  _sh_prstore_object(shr, &locals.t0, 24, &locals.t2);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t1, get_symbols(shUnit)[50] /*starlight*/, &locals.t0, get_write_prop_cache(shUnit) + 5);
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// none:0,0
static SHLegacyValue _1_Array(SHRuntime *shr) {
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
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// none:0,0
static SHLegacyValue _2_Array_1_(SHRuntime *shr) {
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
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// none:0,0
static SHLegacyValue _3_Array_2_(SHRuntime *shr) {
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
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// TypedLib:1035:14
static SHLegacyValue _4_Symbol(SHRuntime *shr) {
  struct {
    SHLocals head;
    SHLegacyValue t0;
    SHLegacyValue t1;
    SHLegacyValue t2;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 10);
  locals.head.count =3;
  SHUnit *shUnit = shr->units[unit_index];
  locals.t0 = _sh_ljs_undefined();
  locals.t1 = _sh_ljs_undefined();
  locals.t2 = _sh_ljs_undefined();
  if (_sh_ljs_is_undefined(frame[-6]))
    _sh_throw_type_error_ascii(shr, "Class constructor invoked without new");

L0:
  ;
  locals.t0 = _sh_ljs_get_global_object(shr);
  locals.t2 = _sh_ljs_try_get_by_id_rjs(shr,&locals.t0, get_symbols(shUnit)[51] /*TypeError*/, get_read_prop_cache(shUnit) + 1);
  locals.t1 = _sh_ljs_create_this(shr, &locals.t2, &locals.t2, get_read_prop_cache(shUnit) + 2, &shUnit->object_literal_class_cache[3]);
  frame[1] = _sh_ljs_get_string(shr, get_symbols(shUnit)[52] /*Symbol is not a cons...*/);
  frame[4] = locals.t2;
  frame[3] = locals.t2;
  frame[2] = locals.t1;
  locals.t0 = _sh_ljs_call(shr, frame, 1);
  locals.t0 = _sh_ljs_is_object(locals.t0) ? locals.t0 : locals.t1;
  _sh_throw(shr, locals.t0);
}
// none:0,0
static SHLegacyValue _5_Object(SHRuntime *shr) {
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
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:10:3
static SHLegacyValue _6_call_0(SHRuntime *shr) {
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
  np0 = _sh_ljs_native_pointer_or_throw(shr, SLNullNode());
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:18:3
static SHLegacyValue _7_call_1(SHRuntime *shr) {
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
  np0 = _sh_ljs_native_pointer_or_throw(shr, SLNodeFromHandle(_sh_ljs_get_double(np0)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:26:3
static SHLegacyValue _8_call_2(SHRuntime *shr) {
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
  np0 = _sh_ljs_native_pointer_or_throw(shr, SLParent(_sh_ljs_get_native_pointer(np0)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:34:3
static SHLegacyValue _9_call_3(SHRuntime *shr) {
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
  np0 = _sh_ljs_native_pointer_or_throw(shr, SLFirstChild(_sh_ljs_get_native_pointer(np0)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:42:3
static SHLegacyValue _10_call_4(SHRuntime *shr) {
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
  np0 = _sh_ljs_native_pointer_or_throw(shr, SLNextSibling(_sh_ljs_get_native_pointer(np0)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:50:3
static SHLegacyValue _11_call_5(SHRuntime *shr) {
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
  np0 = _sh_ljs_double(_sh_to_double_uint64_or_throw(shr, SLChildCount(_sh_ljs_get_native_pointer(np0))));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:58:3
static SHLegacyValue _12_call_6(SHRuntime *shr) {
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
  SLAppendChild(_sh_ljs_get_native_pointer(np0), _sh_ljs_get_native_pointer(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:66:3
static SHLegacyValue _13_call_7(SHRuntime *shr) {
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
  SLInsertBefore(_sh_ljs_get_native_pointer(np0), _sh_ljs_get_native_pointer(np1), _sh_ljs_get_native_pointer(np2));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:74:3
static SHLegacyValue _14_call_8(SHRuntime *shr) {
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
  SLRemoveChild(_sh_ljs_get_native_pointer(np0), _sh_ljs_get_native_pointer(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:82:3
static SHLegacyValue _15_call_9(SHRuntime *shr) {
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
  SLSolve(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1), (float)_sh_ljs_get_double(np2));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:90:3
static SHLegacyValue _16_call_10(SHRuntime *shr) {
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
  SLApplyLayout(_sh_ljs_get_native_pointer(np0));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:98:3
static SHLegacyValue _17_call_11(SHRuntime *shr) {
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
  SLSetWidth(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:106:3
static SHLegacyValue _18_call_12(SHRuntime *shr) {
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
  SLSetHeight(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:114:3
static SHLegacyValue _19_call_13(SHRuntime *shr) {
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
  SLSetFlexGrow(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:122:3
static SHLegacyValue _20_call_14(SHRuntime *shr) {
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
  SLSetFlexShrink(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:130:3
static SHLegacyValue _21_call_15(SHRuntime *shr) {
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
  SLSetFlexBasis(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:138:3
static SHLegacyValue _22_call_16(SHRuntime *shr) {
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
  ffigen_starlight_SLSetFlexDirection(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:146:3
static SHLegacyValue _23_call_17(SHRuntime *shr) {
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
  ffigen_starlight_SLSetJustifyContent(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:154:3
static SHLegacyValue _24_call_18(SHRuntime *shr) {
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
  ffigen_starlight_SLSetAlignItems(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:162:3
static SHLegacyValue _25_call_19(SHRuntime *shr) {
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
  ffigen_starlight_SLSetAlignSelf(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:170:3
static SHLegacyValue _26_call_20(SHRuntime *shr) {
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
  ffigen_starlight_SLSetPositionType(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:178:3
static SHLegacyValue _27_call_21(SHRuntime *shr) {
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
  ffigen_starlight_SLSetInset(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)), (float)_sh_ljs_get_double(np2));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:186:3
static SHLegacyValue _28_call_22(SHRuntime *shr) {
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
  ffigen_starlight_SLSetMargin(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)), (float)_sh_ljs_get_double(np2));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:194:3
static SHLegacyValue _29_call_23(SHRuntime *shr) {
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
  ffigen_starlight_SLSetPadding(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)), (float)_sh_ljs_get_double(np2));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:202:3
static SHLegacyValue _30_call_24(SHRuntime *shr) {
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
  ffigen_starlight_SLSetBorder(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)), (float)_sh_ljs_get_double(np2));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
static unsigned char s_literal_val_buffer[190] = {240,47,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,4,0,0,0,5,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,4,0,0,0,5,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,};
static unsigned char s_obj_key_buffer[96] = {208,47,0,0,1,0,2,0,3,0,4,0,5,0,6,0,7,0,8,0,9,0,10,0,11,0,12,0,13,0,14,0,15,0,16,0,17,0,18,0,19,0,20,0,21,0,22,0,23,0,24,0,25,0,26,0,27,0,28,0,29,0,30,0,31,0,32,0,33,0,34,0,35,0,36,0,37,0,38,0,39,0,40,0,41,0,42,0,43,0,44,0,45,0,46,0,};
static const SHShapeTableEntry s_obj_shape_table[] = {
  { .key_buffer_offset = 0, .num_props = 0 },
  { .key_buffer_offset = 0, .num_props = 0 },
  { .key_buffer_offset = 0, .num_props = 47 },
  { .key_buffer_offset = 0, .num_props = 0 },
};
static unsigned char s_regexp_storage[0] = {};
static const SHRegExpTableEntry s_regexp_table[] = {
};

static const SHSrcLoc s_source_locations[] = {
  { .filename_idx = 47, .line = 0, .column = 0 },
};

static SHNativeFuncInfo s_function_info_table[] = {
  { .name_index = 53, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 54, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 54, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 54, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 55, .arg_count = 0, .prohibit_invoke = 0, .kind = 0 },
  { .name_index = 56, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 57, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 58, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 59, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 60, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 61, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 62, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 63, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 64, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 65, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 66, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 67, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 68, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 69, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 70, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 71, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 72, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 73, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 74, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 75, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 76, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 77, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 78, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 79, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 80, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 81, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
};
static const char s_ascii_pool[] = {
  'S', 'L', 'N', 'u', 'l', 'l', 'N', 'o', 'd', 'e', '\0',
  'S', 'L', 'N', 'o', 'd', 'e', 'F', 'r', 'o', 'm', 'H', 'a', 'n', 'd', 'l', 'e', '\0',
  'S', 'L', 'P', 'a', 'r', 'e', 'n', 't', '\0',
  'S', 'L', 'F', 'i', 'r', 's', 't', 'C', 'h', 'i', 'l', 'd', '\0',
  'S', 'L', 'N', 'e', 'x', 't', 'S', 'i', 'b', 'l', 'i', 'n', 'g', '\0',
  'S', 'L', 'C', 'h', 'i', 'l', 'd', 'C', 'o', 'u', 'n', 't', '\0',
  'S', 'L', 'A', 'p', 'p', 'e', 'n', 'd', 'C', 'h', 'i', 'l', 'd', '\0',
  'S', 'L', 'I', 'n', 's', 'e', 'r', 't', 'B', 'e', 'f', 'o', 'r', 'e', '\0',
  'S', 'L', 'R', 'e', 'm', 'o', 'v', 'e', 'C', 'h', 'i', 'l', 'd', '\0',
  'S', 'L', 'S', 'o', 'l', 'v', 'e', '\0',
  'S', 'L', 'A', 'p', 'p', 'l', 'y', 'L', 'a', 'y', 'o', 'u', 't', '\0',
  'S', 'L', 'S', 'e', 't', 'W', 'i', 'd', 't', 'h', '\0',
  'S', 'L', 'S', 'e', 't', 'H', 'e', 'i', 'g', 'h', 't', '\0',
  'S', 'L', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'G', 'r', 'o', 'w', '\0',
  'S', 'L', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'S', 'h', 'r', 'i', 'n', 'k', '\0',
  'S', 'L', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'B', 'a', 's', 'i', 's', '\0',
  'S', 'L', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', '\0',
  'S', 'L', 'S', 'e', 't', 'J', 'u', 's', 't', 'i', 'f', 'y', 'C', 'o', 'n', 't', 'e', 'n', 't', '\0',
  'S', 'L', 'S', 'e', 't', 'A', 'l', 'i', 'g', 'n', 'I', 't', 'e', 'm', 's', '\0',
  'S', 'L', 'S', 'e', 't', 'A', 'l', 'i', 'g', 'n', 'S', 'e', 'l', 'f', '\0',
  'S', 'L', 'S', 'e', 't', 'P', 'o', 's', 'i', 't', 'i', 'o', 'n', 'T', 'y', 'p', 'e', '\0',
  'S', 'L', 'S', 'e', 't', 'I', 'n', 's', 'e', 't', '\0',
  'S', 'L', 'S', 'e', 't', 'M', 'a', 'r', 'g', 'i', 'n', '\0',
  'S', 'L', 'S', 'e', 't', 'P', 'a', 'd', 'd', 'i', 'n', 'g', '\0',
  'S', 'L', 'S', 'e', 't', 'B', 'o', 'r', 'd', 'e', 'r', '\0',
  'S', 'L', 'C', 'o', 'l', 'u', 'm', 'n', '\0',
  'S', 'L', 'R', 'o', 'w', '\0',
  'S', 'L', 'R', 'o', 'w', 'R', 'e', 'v', 'e', 'r', 's', 'e', '\0',
  'S', 'L', 'C', 'o', 'l', 'u', 'm', 'n', 'R', 'e', 'v', 'e', 'r', 's', 'e', '\0',
  'S', 'L', 'J', 'u', 's', 't', 'i', 'f', 'y', 'S', 't', 'a', 'r', 't', '\0',
  'S', 'L', 'J', 'u', 's', 't', 'i', 'f', 'y', 'C', 'e', 'n', 't', 'e', 'r', '\0',
  'S', 'L', 'J', 'u', 's', 't', 'i', 'f', 'y', 'E', 'n', 'd', '\0',
  'S', 'L', 'J', 'u', 's', 't', 'i', 'f', 'y', 'S', 'p', 'a', 'c', 'e', 'B', 'e', 't', 'w', 'e', 'e', 'n', '\0',
  'S', 'L', 'J', 'u', 's', 't', 'i', 'f', 'y', 'S', 'p', 'a', 'c', 'e', 'A', 'r', 'o', 'u', 'n', 'd', '\0',
  'S', 'L', 'J', 'u', 's', 't', 'i', 'f', 'y', 'S', 'p', 'a', 'c', 'e', 'E', 'v', 'e', 'n', 'l', 'y', '\0',
  'S', 'L', 'A', 'l', 'i', 'g', 'n', 'A', 'u', 't', 'o', '\0',
  'S', 'L', 'A', 'l', 'i', 'g', 'n', 'S', 't', 'r', 'e', 't', 'c', 'h', '\0',
  'S', 'L', 'A', 'l', 'i', 'g', 'n', 'S', 't', 'a', 'r', 't', '\0',
  'S', 'L', 'A', 'l', 'i', 'g', 'n', 'E', 'n', 'd', '\0',
  'S', 'L', 'A', 'l', 'i', 'g', 'n', 'C', 'e', 'n', 't', 'e', 'r', '\0',
  'S', 'L', 'A', 'l', 'i', 'g', 'n', 'B', 'a', 's', 'e', 'l', 'i', 'n', 'e', '\0',
  'S', 'L', 'A', 'b', 's', 'o', 'l', 'u', 't', 'e', '\0',
  'S', 'L', 'R', 'e', 'l', 'a', 't', 'i', 'v', 'e', '\0',
  'S', 'L', 'L', 'e', 'f', 't', '\0',
  'S', 'L', 'R', 'i', 'g', 'h', 't', '\0',
  'S', 'L', 'T', 'o', 'p', '\0',
  'S', 'L', 'B', 'o', 't', 't', 'o', 'm', '\0',
  '\0',
  'p', 'r', 'o', 't', 'o', 't', 'y', 'p', 'e', '\0',
  'g', 'l', 'o', 'b', 'a', 'l', 'T', 'h', 'i', 's', '\0',
  's', 't', 'a', 'r', 'l', 'i', 'g', 'h', 't', '\0',
  'T', 'y', 'p', 'e', 'E', 'r', 'r', 'o', 'r', '\0',
  'S', 'y', 'm', 'b', 'o', 'l', ' ', 'i', 's', ' ', 'n', 'o', 't', ' ', 'a', ' ', 'c', 'o', 'n', 's', 't', 'r', 'u', 'c', 't', 'o', 'r', '\0',
  'g', 'l', 'o', 'b', 'a', 'l', '\0',
  'A', 'r', 'r', 'a', 'y', '\0',
  'S', 'y', 'm', 'b', 'o', 'l', '\0',
  'O', 'b', 'j', 'e', 'c', 't', '\0',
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
  'c', 'a', 'l', 'l', '_', '1', '4', '\0',
  'c', 'a', 'l', 'l', '_', '1', '5', '\0',
  'c', 'a', 'l', 'l', '_', '1', '6', '\0',
  'c', 'a', 'l', 'l', '_', '1', '7', '\0',
  'c', 'a', 'l', 'l', '_', '1', '8', '\0',
  'c', 'a', 'l', 'l', '_', '1', '9', '\0',
  'c', 'a', 'l', 'l', '_', '2', '0', '\0',
  'c', 'a', 'l', 'l', '_', '2', '1', '\0',
  'c', 'a', 'l', 'l', '_', '2', '2', '\0',
  'c', 'a', 'l', 'l', '_', '2', '3', '\0',
  'c', 'a', 'l', 'l', '_', '2', '4', '\0',
};
static const char16_t s_u16_pool[] = {
};
static const uint32_t s_strings[] = {0,10,3718028724,11,16,3625563566,28,8,1581253366,37,12,1027800172,50,13,1839768882,64,12,3473144783,77,13,2430663991,91,14,3648620666,106,13,1689552513,120,7,3273492845,128,13,3906533823,142,10,1183084594,153,11,2048827045,165,13,3214661373,179,15,2387960123,195,14,1215136212,210,18,1671831924,229,19,3713052052,249,15,2543974715,265,14,2821853894,280,17,3585361187,298,10,3554932051,309,11,3041005280,321,12,500581804,334,11,317963954,346,8,1659779998,355,5,2130367691,361,12,1592009774,374,15,1924082103,390,14,1623099374,405,15,4249172432,421,12,4005452740,434,21,646845191,456,20,2629296911,477,20,1248132176,498,11,3936469783,510,14,1456509667,525,12,2719582920,538,10,2547322021,549,13,825498958,563,15,817545570,579,10,798930533,590,10,617755015,601,6,3424768457,608,7,896120604,616,5,4123043358,622,8,4111038849,631,0,0,632,9,2155634493,642,10,4077459857,653,9,2557462488,663,9,2467505850,673,27,892550522,701,6,615793799,708,5,3111565995,714,6,4220271922,721,6,2518018554,728,6,3288097073,735,6,3288096192,742,6,3288095187,749,6,3288094178,756,6,3288093165,763,6,3288092060,770,6,3288091023,777,6,3288090046,784,6,3288089001,791,6,3288087640,798,7,3080834439,806,7,3080843638,814,7,3080844645,822,7,3080845652,830,7,3080846659,838,7,3080839474,846,7,3080840481,854,7,3080841488,862,7,3080842511,870,7,3080818942,878,7,3081893787,886,7,3081894828,894,7,3081895869,902,7,3081888718,910,7,3081889759,};
#define CREATE_THIS_UNIT sh_export_starlight
struct UnitData {
  SHUnit unit;
  SHSymbolID symbol_data[82];
  SHWritePropertyCacheEntry write_prop_cache_data[6];
  SHReadPropertyCacheEntry read_prop_cache_data[3];
  SHPrivateNameCacheEntry private_name_cache_data[0];
  SHCompressedPointer object_literal_class_cache[4];
};
SHUnit *CREATE_THIS_UNIT(void) {
  struct UnitData *unit_data = calloc(sizeof(struct UnitData), 1);
  *unit_data = (struct UnitData){.unit = {.index = &unit_index,.num_symbols =82, .num_write_prop_cache_entries = 6, .num_read_prop_cache_entries = 3, .ascii_pool = s_ascii_pool, .u16_pool = s_u16_pool,.strings = s_strings, .symbols = unit_data->symbol_data,.write_prop_cache = unit_data->write_prop_cache_data,.read_prop_cache = unit_data->read_prop_cache_data, .private_name_cache = unit_data->private_name_cache_data, .obj_key_buffer = s_obj_key_buffer, .obj_key_buffer_size = 96, .literal_val_buffer = s_literal_val_buffer, .literal_val_buffer_size = 190, .obj_shape_table = s_obj_shape_table, .obj_shape_table_count = 4, .object_literal_class_cache = unit_data->object_literal_class_cache, .regexp_storage = s_regexp_storage, .regexp_table = s_regexp_table, .num_regexps = 0, .source_locations = s_source_locations, .source_locations_size = 1, .unit_main = _0_global, .unit_main_info = &s_function_info_table[0], .unit_name = "sh_compiled" }};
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
