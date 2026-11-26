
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
static SHLegacyValue _31_call_25(SHRuntime *shr);
static SHLegacyValue _32_call_26(SHRuntime *shr);
static SHLegacyValue _33_call_27(SHRuntime *shr);
static SHLegacyValue _34_call_28(SHRuntime *shr);
static SHLegacyValue _35_call_29(SHRuntime *shr);
static SHLegacyValue _36_call_30(SHRuntime *shr);
static SHLegacyValue _37_call_31(SHRuntime *shr);
static SHLegacyValue _38_call_32(SHRuntime *shr);
static SHLegacyValue _39_call_33(SHRuntime *shr);
static SHLegacyValue _40_call_34(SHRuntime *shr);
static SHLegacyValue _41_call_35(SHRuntime *shr);
static SHLegacyValue _42_call_36(SHRuntime *shr);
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
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[91] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 0);
  locals.t1 = _sh_ljs_new_object_with_parent(shr, shUnit, &np0, 1);
  locals.t0 = _sh_ljs_create_closure(shr, NULL, _2_Array_1_, &s_function_info_table[2], shUnit);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[91] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 1);
  locals.t1 = _sh_ljs_new_object_with_parent(shr, shUnit, &np0, 1);
  locals.t0 = _sh_ljs_create_closure(shr, NULL, _3_Array_2_, &s_function_info_table[3], shUnit);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[91] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 2);
  locals.t1 = _sh_ljs_new_object_with_parent(shr, shUnit, &np0, 1);
  locals.t0 = _sh_ljs_create_closure(shr, NULL, _4_Symbol, &s_function_info_table[4], shUnit);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[91] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 3);
  locals.t1 = _sh_ljs_new_object_with_parent(shr, shUnit, &np0, 1);
  locals.t0 = _sh_ljs_create_closure(shr, NULL, _5_Object, &s_function_info_table[5], shUnit);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t0, get_symbols(shUnit)[91] /*prototype*/, &locals.t1, get_write_prop_cache(shUnit) + 4);
  locals.t0 = _sh_ljs_get_global_object(shr);
  locals.t1 = _sh_ljs_try_get_by_id_rjs(shr,&locals.t0, get_symbols(shUnit)[92] /*globalThis*/, get_read_prop_cache(shUnit) + 0);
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
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _31_call_25, &s_function_info_table[31], shUnit);
  _sh_prstore_object(shr, &locals.t0, 25, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _32_call_26, &s_function_info_table[32], shUnit);
  _sh_prstore_object(shr, &locals.t0, 26, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _33_call_27, &s_function_info_table[33], shUnit);
  _sh_prstore_object(shr, &locals.t0, 27, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _34_call_28, &s_function_info_table[34], shUnit);
  _sh_prstore_object(shr, &locals.t0, 28, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _35_call_29, &s_function_info_table[35], shUnit);
  _sh_prstore_object(shr, &locals.t0, 29, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _36_call_30, &s_function_info_table[36], shUnit);
  _sh_prstore_object(shr, &locals.t0, 30, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _37_call_31, &s_function_info_table[37], shUnit);
  _sh_prstore_object(shr, &locals.t0, 31, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _38_call_32, &s_function_info_table[38], shUnit);
  _sh_prstore_object(shr, &locals.t0, 32, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _39_call_33, &s_function_info_table[39], shUnit);
  _sh_prstore_object(shr, &locals.t0, 33, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _40_call_34, &s_function_info_table[40], shUnit);
  _sh_prstore_object(shr, &locals.t0, 34, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _41_call_35, &s_function_info_table[41], shUnit);
  _sh_prstore_object(shr, &locals.t0, 35, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _42_call_36, &s_function_info_table[42], shUnit);
  _sh_prstore_object(shr, &locals.t0, 36, &locals.t2);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t1, get_symbols(shUnit)[93] /*yoga*/, &locals.t0, get_write_prop_cache(shUnit) + 5);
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
  locals.t2 = _sh_ljs_try_get_by_id_rjs(shr,&locals.t0, get_symbols(shUnit)[94] /*TypeError*/, get_read_prop_cache(shUnit) + 1);
  locals.t1 = _sh_ljs_create_this(shr, &locals.t2, &locals.t2, get_read_prop_cache(shUnit) + 2, &shUnit->object_literal_class_cache[3]);
  frame[1] = _sh_ljs_get_string(shr, get_symbols(shUnit)[95] /*Symbol is not a cons...*/);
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
  np0 = _sh_ljs_native_pointer_or_throw(shr, YGNodeNew());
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
  YGNodeFreeRecursive(_sh_ljs_get_native_pointer(np0));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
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
  np0 = _sh_ljs_double(_sh_to_double_uint64_or_throw(shr, YGNodeGetChildCount(_sh_ljs_get_native_pointer(np0))));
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
  SHLegacyValue np1 = _sh_ljs_undefined();

L0:
  ;
  np1 = _sh_ljs_param(frame, 2);
  np0 = _sh_ljs_param(frame, 1);
  YGNodeRemoveChild(_sh_ljs_get_native_pointer(np0), _sh_ljs_get_native_pointer(np1));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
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
  SHLegacyValue np1 = _sh_ljs_undefined();

L0:
  ;
  np1 = _sh_ljs_param(frame, 2);
  np0 = _sh_ljs_param(frame, 1);
  np0 = _sh_ljs_native_pointer_or_throw(shr, YGNodeGetChild(_sh_ljs_get_native_pointer(np0), _sh_to_uint64_double_or_throw(shr, _sh_ljs_get_double(np1))));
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
  YGNodeStyleSetWidth(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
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

L0:
  ;
  np0 = _sh_ljs_param(frame, 1);
  YGNodeStyleSetWidthAuto(_sh_ljs_get_native_pointer(np0));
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
  YGNodeStyleSetHeight(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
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

L0:
  ;
  np0 = _sh_ljs_param(frame, 1);
  YGNodeStyleSetHeightAuto(_sh_ljs_get_native_pointer(np0));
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
  SHLegacyValue np1 = _sh_ljs_undefined();

L0:
  ;
  np1 = _sh_ljs_param(frame, 2);
  np0 = _sh_ljs_param(frame, 1);
  YGNodeStyleSetFlex(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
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
  YGNodeStyleSetFlexShrink(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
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
  YGNodeStyleSetFlexGrow(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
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
  ffigen_yoga_YGNodeStyleSetOverflow(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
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
  SHLegacyValue np2 = _sh_ljs_undefined();

L0:
  ;
  np2 = _sh_ljs_param(frame, 3);
  np1 = _sh_ljs_param(frame, 2);
  np0 = _sh_ljs_param(frame, 1);
  ffigen_yoga_YGNodeStyleSetMargin(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)), (float)_sh_ljs_get_double(np2));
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
  ffigen_yoga_YGNodeStyleSetMarginAuto(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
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
  SHLegacyValue np2 = _sh_ljs_undefined();

L0:
  ;
  np2 = _sh_ljs_param(frame, 3);
  np1 = _sh_ljs_param(frame, 2);
  np0 = _sh_ljs_param(frame, 1);
  ffigen_yoga_YGNodeStyleSetPadding(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)), (float)_sh_ljs_get_double(np2));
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
  ffigen_yoga_YGNodeStyleSetJustifyContent(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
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
  ffigen_yoga_YGNodeStyleSetAlignItems(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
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
  ffigen_yoga_YGNodeStyleSetAlignSelf(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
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
  ffigen_yoga_YGNodeStyleSetFlexDirection(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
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
  ffigen_yoga_YGNodeStyleSetBorder(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)), (float)_sh_ljs_get_double(np2));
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

L0:
  ;
  np0 = _sh_ljs_param(frame, 1);
  np1 = _sh_ljs_double((double)(bool)YGNodeGetHasNewLayout(_sh_ljs_get_native_pointer(np0)));
  np0 = _sh_ljs_double(0);
  np0 = _sh_ljs_bool(_sh_ljs_get_double(np1) != _sh_ljs_get_double(np0));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:203:3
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
  YGNodeSetHasNewLayout(_sh_ljs_get_native_pointer(np0), (bool)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:212:3
static SHLegacyValue _31_call_25(SHRuntime *shr) {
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
// Generated/native.ts:220:3
static SHLegacyValue _32_call_26(SHRuntime *shr) {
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
// Generated/native.ts:228:3
static SHLegacyValue _33_call_27(SHRuntime *shr) {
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
// Generated/native.ts:236:3
static SHLegacyValue _34_call_28(SHRuntime *shr) {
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
// Generated/native.ts:244:3
static SHLegacyValue _35_call_29(SHRuntime *shr) {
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
// Generated/native.ts:253:3
static SHLegacyValue _36_call_30(SHRuntime *shr) {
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
// Generated/native.ts:262:3
static SHLegacyValue _37_call_31(SHRuntime *shr) {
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
  np0 = _sh_ljs_native_pointer_or_throw(shr, YGNodeGetOwner(_sh_ljs_get_native_pointer(np0)));
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:270:3
static SHLegacyValue _38_call_32(SHRuntime *shr) {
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
  ffigen_yoga_YGNodeStyleSetPositionType(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:278:3
static SHLegacyValue _39_call_33(SHRuntime *shr) {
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
  ffigen_yoga_YGNodeStyleSetPosition(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)), (float)_sh_ljs_get_double(np2));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:286:3
static SHLegacyValue _40_call_34(SHRuntime *shr) {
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
  ffigen_yoga_YGNodeStyleSetFlexWrap(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:294:3
static SHLegacyValue _41_call_35(SHRuntime *shr) {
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
  ffigen_yoga_YGNodeStyleSetGap(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)), (float)_sh_ljs_get_double(np2));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:302:3
static SHLegacyValue _42_call_36(SHRuntime *shr) {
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
  ffigen_yoga_YGNodeStyleSetDisplay(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
static unsigned char s_literal_val_buffer[362] = {240,90,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,4,0,0,0,5,0,0,0,6,0,0,0,7,0,0,0,8,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,4,0,0,0,5,0,0,0,6,0,0,0,7,0,0,0,8,0,0,0,9,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,4,0,0,0,5,0,0,0,6,0,0,0,7,0,0,0,8,0,0,0,9,0,0,0,10,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,};
static unsigned char s_obj_key_buffer[182] = {208,90,0,0,1,0,2,0,3,0,4,0,5,0,6,0,7,0,8,0,9,0,10,0,11,0,12,0,13,0,14,0,15,0,16,0,17,0,18,0,19,0,20,0,21,0,22,0,23,0,24,0,25,0,26,0,27,0,28,0,29,0,30,0,31,0,32,0,33,0,34,0,35,0,36,0,37,0,38,0,39,0,40,0,41,0,42,0,43,0,44,0,45,0,46,0,47,0,48,0,49,0,50,0,51,0,52,0,53,0,54,0,55,0,56,0,57,0,58,0,59,0,60,0,61,0,62,0,63,0,64,0,65,0,66,0,67,0,68,0,69,0,70,0,71,0,72,0,73,0,74,0,75,0,76,0,77,0,78,0,79,0,80,0,81,0,82,0,83,0,84,0,85,0,86,0,87,0,88,0,89,0,};
static const SHShapeTableEntry s_obj_shape_table[] = {
  { .key_buffer_offset = 0, .num_props = 0 },
  { .key_buffer_offset = 0, .num_props = 0 },
  { .key_buffer_offset = 0, .num_props = 90 },
  { .key_buffer_offset = 0, .num_props = 0 },
};
static unsigned char s_regexp_storage[0] = {};
static const SHRegExpTableEntry s_regexp_table[] = {
};

static const SHSrcLoc s_source_locations[] = {
  { .filename_idx = 90, .line = 0, .column = 0 },
};

static SHNativeFuncInfo s_function_info_table[] = {
  { .name_index = 96, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 97, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 97, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 97, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 98, .arg_count = 0, .prohibit_invoke = 0, .kind = 0 },
  { .name_index = 99, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 100, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 101, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 102, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 103, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 104, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 105, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 106, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 107, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 108, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 109, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 110, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 111, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 112, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 113, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 114, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 115, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 116, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 117, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 118, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 119, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 120, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 121, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 122, .arg_count = 4, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 123, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 124, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 125, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 126, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 127, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 128, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 129, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 130, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 131, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 132, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 133, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 134, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 135, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 136, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
};
static const char s_ascii_pool[] = {
  'Y', 'G', 'N', 'o', 'd', 'e', 'N', 'e', 'w', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'F', 'r', 'e', 'e', 'R', 'e', 'c', 'u', 'r', 's', 'i', 'v', 'e', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'I', 'n', 's', 'e', 'r', 't', 'C', 'h', 'i', 'l', 'd', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'G', 'e', 't', 'C', 'h', 'i', 'l', 'd', 'C', 'o', 'u', 'n', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'R', 'e', 'm', 'o', 'v', 'e', 'C', 'h', 'i', 'l', 'd', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'G', 'e', 't', 'C', 'h', 'i', 'l', 'd', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'W', 'i', 'd', 't', 'h', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'W', 'i', 'd', 't', 'h', 'A', 'u', 't', 'o', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'H', 'e', 'i', 'g', 'h', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'H', 'e', 'i', 'g', 'h', 't', 'A', 'u', 't', 'o', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'F', 'l', 'e', 'x', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'S', 'h', 'r', 'i', 'n', 'k', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'G', 'r', 'o', 'w', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'O', 'v', 'e', 'r', 'f', 'l', 'o', 'w', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'M', 'a', 'r', 'g', 'i', 'n', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'M', 'a', 'r', 'g', 'i', 'n', 'A', 'u', 't', 'o', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'P', 'a', 'd', 'd', 'i', 'n', 'g', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'J', 'u', 's', 't', 'i', 'f', 'y', 'C', 'o', 'n', 't', 'e', 'n', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'A', 'l', 'i', 'g', 'n', 'I', 't', 'e', 'm', 's', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'A', 'l', 'i', 'g', 'n', 'S', 'e', 'l', 'f', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'B', 'o', 'r', 'd', 'e', 'r', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'C', 'a', 'l', 'c', 'u', 'l', 'a', 't', 'e', 'L', 'a', 'y', 'o', 'u', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'G', 'e', 't', 'H', 'a', 's', 'N', 'e', 'w', 'L', 'a', 'y', 'o', 'u', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 'e', 't', 'H', 'a', 's', 'N', 'e', 'w', 'L', 'a', 'y', 'o', 'u', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'W', 'i', 'd', 't', 'h', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'H', 'e', 'i', 'g', 'h', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'L', 'e', 'f', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'T', 'o', 'p', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 'e', 't', 'I', 's', 'R', 'e', 'f', 'e', 'r', 'e', 'n', 'c', 'e', 'B', 'a', 's', 'e', 'l', 'i', 'n', 'e', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'I', 's', 'R', 'e', 'f', 'e', 'r', 'e', 'n', 'c', 'e', 'B', 'a', 's', 'e', 'l', 'i', 'n', 'e', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'G', 'e', 't', 'O', 'w', 'n', 'e', 'r', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'P', 'o', 's', 'i', 't', 'i', 'o', 'n', 'T', 'y', 'p', 'e', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'P', 'o', 's', 'i', 't', 'i', 'o', 'n', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'W', 'r', 'a', 'p', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'G', 'a', 'p', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'D', 'i', 's', 'p', 'l', 'a', 'y', '\0',
  'Y', 'G', 'O', 'v', 'e', 'r', 'f', 'l', 'o', 'w', 'V', 'i', 's', 'i', 'b', 'l', 'e', '\0',
  'Y', 'G', 'O', 'v', 'e', 'r', 'f', 'l', 'o', 'w', 'H', 'i', 'd', 'd', 'e', 'n', '\0',
  'Y', 'G', 'O', 'v', 'e', 'r', 'f', 'l', 'o', 'w', 'S', 'c', 'r', 'o', 'l', 'l', '\0',
  'Y', 'G', 'E', 'd', 'g', 'e', 'L', 'e', 'f', 't', '\0',
  'Y', 'G', 'E', 'd', 'g', 'e', 'T', 'o', 'p', '\0',
  'Y', 'G', 'E', 'd', 'g', 'e', 'R', 'i', 'g', 'h', 't', '\0',
  'Y', 'G', 'E', 'd', 'g', 'e', 'B', 'o', 't', 't', 'o', 'm', '\0',
  'Y', 'G', 'E', 'd', 'g', 'e', 'S', 't', 'a', 'r', 't', '\0',
  'Y', 'G', 'E', 'd', 'g', 'e', 'E', 'n', 'd', '\0',
  'Y', 'G', 'E', 'd', 'g', 'e', 'H', 'o', 'r', 'i', 'z', 'o', 'n', 't', 'a', 'l', '\0',
  'Y', 'G', 'E', 'd', 'g', 'e', 'V', 'e', 'r', 't', 'i', 'c', 'a', 'l', '\0',
  'Y', 'G', 'E', 'd', 'g', 'e', 'A', 'l', 'l', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'A', 'u', 't', 'o', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'F', 'l', 'e', 'x', 'S', 't', 'a', 'r', 't', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'C', 'e', 'n', 't', 'e', 'r', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'F', 'l', 'e', 'x', 'E', 'n', 'd', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'S', 'p', 'a', 'c', 'e', 'B', 'e', 't', 'w', 'e', 'e', 'n', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'S', 'p', 'a', 'c', 'e', 'A', 'r', 'o', 'u', 'n', 'd', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'S', 'p', 'a', 'c', 'e', 'E', 'v', 'e', 'n', 'l', 'y', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'S', 't', 'r', 'e', 't', 'c', 'h', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'S', 't', 'a', 'r', 't', '\0',
  'Y', 'G', 'J', 'u', 's', 't', 'i', 'f', 'y', 'E', 'n', 'd', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'A', 'u', 't', 'o', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'F', 'l', 'e', 'x', 'S', 't', 'a', 'r', 't', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'C', 'e', 'n', 't', 'e', 'r', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'F', 'l', 'e', 'x', 'E', 'n', 'd', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'S', 't', 'r', 'e', 't', 'c', 'h', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'B', 'a', 's', 'e', 'l', 'i', 'n', 'e', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'S', 'p', 'a', 'c', 'e', 'B', 'e', 't', 'w', 'e', 'e', 'n', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'S', 'p', 'a', 'c', 'e', 'A', 'r', 'o', 'u', 'n', 'd', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'S', 'p', 'a', 'c', 'e', 'E', 'v', 'e', 'n', 'l', 'y', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'S', 't', 'a', 'r', 't', '\0',
  'Y', 'G', 'A', 'l', 'i', 'g', 'n', 'E', 'n', 'd', '\0',
  'Y', 'G', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'C', 'o', 'l', 'u', 'm', 'n', '\0',
  'Y', 'G', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'C', 'o', 'l', 'u', 'm', 'n', 'R', 'e', 'v', 'e', 'r', 's', 'e', '\0',
  'Y', 'G', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'R', 'o', 'w', '\0',
  'Y', 'G', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'R', 'o', 'w', 'R', 'e', 'v', 'e', 'r', 's', 'e', '\0',
  'Y', 'G', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'I', 'n', 'h', 'e', 'r', 'i', 't', '\0',
  'Y', 'G', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'L', 'T', 'R', '\0',
  'Y', 'G', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', 'R', 'T', 'L', '\0',
  'Y', 'G', 'P', 'o', 's', 'i', 't', 'i', 'o', 'n', 'T', 'y', 'p', 'e', 'S', 't', 'a', 't', 'i', 'c', '\0',
  'Y', 'G', 'P', 'o', 's', 'i', 't', 'i', 'o', 'n', 'T', 'y', 'p', 'e', 'R', 'e', 'l', 'a', 't', 'i', 'v', 'e', '\0',
  'Y', 'G', 'P', 'o', 's', 'i', 't', 'i', 'o', 'n', 'T', 'y', 'p', 'e', 'A', 'b', 's', 'o', 'l', 'u', 't', 'e', '\0',
  'Y', 'G', 'W', 'r', 'a', 'p', 'N', 'o', 'W', 'r', 'a', 'p', '\0',
  'Y', 'G', 'W', 'r', 'a', 'p', 'W', 'r', 'a', 'p', '\0',
  'Y', 'G', 'W', 'r', 'a', 'p', 'W', 'r', 'a', 'p', 'R', 'e', 'v', 'e', 'r', 's', 'e', '\0',
  'Y', 'G', 'G', 'u', 't', 't', 'e', 'r', 'C', 'o', 'l', 'u', 'm', 'n', '\0',
  'Y', 'G', 'G', 'u', 't', 't', 'e', 'r', 'R', 'o', 'w', '\0',
  'Y', 'G', 'G', 'u', 't', 't', 'e', 'r', 'A', 'l', 'l', '\0',
  'Y', 'G', 'D', 'i', 's', 'p', 'l', 'a', 'y', 'F', 'l', 'e', 'x', '\0',
  'Y', 'G', 'D', 'i', 's', 'p', 'l', 'a', 'y', 'N', 'o', 'n', 'e', '\0',
  'Y', 'G', 'D', 'i', 's', 'p', 'l', 'a', 'y', 'C', 'o', 'n', 't', 'e', 'n', 't', 's', '\0',
  'Y', 'G', 'D', 'i', 's', 'p', 'l', 'a', 'y', 'G', 'r', 'i', 'd', '\0',
  '\0',
  'p', 'r', 'o', 't', 'o', 't', 'y', 'p', 'e', '\0',
  'g', 'l', 'o', 'b', 'a', 'l', 'T', 'h', 'i', 's', '\0',
  'y', 'o', 'g', 'a', '\0',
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
  'c', 'a', 'l', 'l', '_', '2', '5', '\0',
  'c', 'a', 'l', 'l', '_', '2', '6', '\0',
  'c', 'a', 'l', 'l', '_', '2', '7', '\0',
  'c', 'a', 'l', 'l', '_', '2', '8', '\0',
  'c', 'a', 'l', 'l', '_', '2', '9', '\0',
  'c', 'a', 'l', 'l', '_', '3', '0', '\0',
  'c', 'a', 'l', 'l', '_', '3', '1', '\0',
  'c', 'a', 'l', 'l', '_', '3', '2', '\0',
  'c', 'a', 'l', 'l', '_', '3', '3', '\0',
  'c', 'a', 'l', 'l', '_', '3', '4', '\0',
  'c', 'a', 'l', 'l', '_', '3', '5', '\0',
  'c', 'a', 'l', 'l', '_', '3', '6', '\0',
};
static const char16_t s_u16_pool[] = {
};
static const uint32_t s_strings[] = {0,9,2811728970,10,19,1353276296,30,17,781421224,48,19,779943180,68,17,2187927618,86,14,2302172033,101,19,2476209604,121,23,683718388,145,20,425657010,166,24,2636716553,191,18,202944853,210,24,1853169051,235,22,3559419914,258,22,2266265966,281,20,2581408117,302,24,2425181850,327,21,950518459,349,28,3437110449,378,24,3480175900,403,23,3254898680,427,27,1359157166,455,20,3375429078,476,21,4213081591,498,21,3606202440,520,21,3120420113,542,20,1644763108,563,21,348134991,585,19,2156871111,605,18,2114269519,624,28,2405108628,653,25,1569555548,679,14,124570310,694,26,174341141,721,22,2757657168,744,22,3258060013,767,17,4084537930,785,21,3443516028,807,17,872060618,825,16,690124901,842,16,2119774073,859,10,1311668438,870,9,1162616859,880,11,1021354037,892,12,3191934101,905,11,276021814,917,9,1324203792,927,16,1518182085,944,14,2173397559,959,9,1122842486,969,13,912080155,983,18,3496722288,1002,15,159024786,1018,16,842932080,1035,21,3258094658,1057,20,653823094,1078,20,2353495813,1099,16,2990982286,1116,14,136956765,1131,12,1007712525,1144,11,3949044911,1156,16,4064823126,1173,13,330934669,1187,14,3033071021,1202,14,4135751597,1217,15,2264172577,1233,19,3544962926,1253,18,160369061,1272,18,3776085993,1291,12,393259670,1304,10,3404994504,1315,21,1829559043,1337,28,1221078259,1366,18,3695874959,1385,25,3122469146,1411,18,1398179256,1430,14,518187130,1445,14,2508957191,1460,20,253874523,1481,22,1191175759,1504,22,477669188,1527,12,3527399137,1540,10,2872837595,1551,17,2432501966,1569,14,170870704,1584,11,3912358720,1596,11,1370857528,1608,13,1144782960,1622,13,3739547940,1636,17,3347844711,1654,13,897039002,1668,0,0,1669,9,2155634493,1679,10,4077459857,1690,4,3840822292,1695,9,2467505850,1705,27,892550522,1733,6,615793799,1740,5,3111565995,1746,6,4220271922,1753,6,2518018554,1760,6,3288097073,1767,6,3288096192,1774,6,3288095187,1781,6,3288094178,1788,6,3288093165,1795,6,3288092060,1802,6,3288091023,1809,6,3288090046,1816,6,3288089001,1823,6,3288087640,1830,7,3080834439,1838,7,3080843638,1846,7,3080844645,1854,7,3080845652,1862,7,3080846659,1870,7,3080839474,1878,7,3080840481,1886,7,3080841488,1894,7,3080842511,1902,7,3080818942,1910,7,3081893787,1918,7,3081894828,1926,7,3081895869,1934,7,3081888718,1942,7,3081889759,1950,7,3081890784,1958,7,3081891825,1966,7,3081834498,1974,7,3081835539,1982,7,3081836580,1990,7,3078737002,1998,7,3078746267,2006,7,3078747276,2014,7,3078748349,2022,7,3078749358,2030,7,3078742239,2038,7,3078743232,};
#define CREATE_THIS_UNIT sh_export_yoga
struct UnitData {
  SHUnit unit;
  SHSymbolID symbol_data[137];
  SHWritePropertyCacheEntry write_prop_cache_data[6];
  SHReadPropertyCacheEntry read_prop_cache_data[3];
  SHPrivateNameCacheEntry private_name_cache_data[0];
  SHCompressedPointer object_literal_class_cache[4];
};
SHUnit *CREATE_THIS_UNIT(void) {
  struct UnitData *unit_data = calloc(sizeof(struct UnitData), 1);
  *unit_data = (struct UnitData){.unit = {.index = &unit_index,.num_symbols =137, .num_write_prop_cache_entries = 6, .num_read_prop_cache_entries = 3, .ascii_pool = s_ascii_pool, .u16_pool = s_u16_pool,.strings = s_strings, .symbols = unit_data->symbol_data,.write_prop_cache = unit_data->write_prop_cache_data,.read_prop_cache = unit_data->read_prop_cache_data, .private_name_cache = unit_data->private_name_cache_data, .obj_key_buffer = s_obj_key_buffer, .obj_key_buffer_size = 182, .literal_val_buffer = s_literal_val_buffer, .literal_val_buffer_size = 362, .obj_shape_table = s_obj_shape_table, .obj_shape_table_count = 4, .object_literal_class_cache = unit_data->object_literal_class_cache, .regexp_storage = s_regexp_storage, .regexp_table = s_regexp_table, .num_regexps = 0, .source_locations = s_source_locations, .source_locations_size = 1, .unit_main = _0_global, .unit_main_info = &s_function_info_table[0], .unit_name = "sh_compiled" }};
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
