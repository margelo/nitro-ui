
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
static SHLegacyValue _15_call_14(SHRuntime *shr);
static SHLegacyValue _16_call_15(SHRuntime *shr);
static SHLegacyValue _17_call_16(SHRuntime *shr);
static SHLegacyValue _18_call_17(SHRuntime *shr);
static SHLegacyValue _19_call_18(SHRuntime *shr);
static SHLegacyValue _20_call_19(SHRuntime *shr);
static SHLegacyValue _21_call_20(SHRuntime *shr);
static SHLegacyValue _22_call_21(SHRuntime *shr);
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
  locals.t1 = _sh_ljs_try_get_by_id_rjs(shr,&locals.t0, get_symbols(shUnit)[51] /*globalThis*/, get_read_prop_cache(shUnit) + 0);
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
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _15_call_14, &s_function_info_table[15], shUnit);
  _sh_prstore_object(shr, &locals.t0, 14, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _16_call_15, &s_function_info_table[16], shUnit);
  _sh_prstore_object(shr, &locals.t0, 15, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _17_call_16, &s_function_info_table[17], shUnit);
  _sh_prstore_object(shr, &locals.t0, 16, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _18_call_17, &s_function_info_table[18], shUnit);
  _sh_prstore_object(shr, &locals.t0, 17, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _19_call_18, &s_function_info_table[19], shUnit);
  _sh_prstore_object(shr, &locals.t0, 18, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _20_call_19, &s_function_info_table[20], shUnit);
  _sh_prstore_object(shr, &locals.t0, 19, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _21_call_20, &s_function_info_table[21], shUnit);
  _sh_prstore_object(shr, &locals.t0, 20, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _22_call_21, &s_function_info_table[22], shUnit);
  _sh_prstore_object(shr, &locals.t0, 21, &locals.t2);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t1, get_symbols(shUnit)[52] /*yoga*/, &locals.t0, get_write_prop_cache(shUnit) + 0);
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
  YGNodeRemoveChild(_sh_ljs_get_native_pointer(np0), _sh_ljs_get_native_pointer(np1));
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
  np0 = _sh_ljs_native_pointer_or_throw(shr, YGNodeGetChild(_sh_ljs_get_native_pointer(np0), _sh_to_uint64_double_or_throw(shr, _sh_ljs_get_double(np1))));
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
  YGNodeStyleSetWidth(_sh_ljs_get_native_pointer(np0), (float)_sh_ljs_get_double(np1));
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
  np1 = _sh_ljs_param(frame, 2);
  np0 = _sh_ljs_param(frame, 1);
  ffigen_yoga_YGNodeStyleSetFlexDirection(_sh_ljs_get_native_pointer(np0), (int32_t)_sh_to_int32_double(_sh_ljs_get_double(np1)));
  np0 = _sh_ljs_undefined();
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// Generated/native.ts:114:3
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
// Generated/native.ts:122:3
static SHLegacyValue _15_call_14(SHRuntime *shr) {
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
// Generated/native.ts:131:3
static SHLegacyValue _16_call_15(SHRuntime *shr) {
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
// Generated/native.ts:140:3
static SHLegacyValue _17_call_16(SHRuntime *shr) {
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
// Generated/native.ts:148:3
static SHLegacyValue _18_call_17(SHRuntime *shr) {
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
// Generated/native.ts:156:3
static SHLegacyValue _19_call_18(SHRuntime *shr) {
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
// Generated/native.ts:164:3
static SHLegacyValue _20_call_19(SHRuntime *shr) {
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
// Generated/native.ts:172:3
static SHLegacyValue _21_call_20(SHRuntime *shr) {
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
// Generated/native.ts:181:3
static SHLegacyValue _22_call_21(SHRuntime *shr) {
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
static unsigned char s_literal_val_buffer[202] = {240,50,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,4,0,0,0,5,0,0,0,6,0,0,0,7,0,0,0,8,0,0,0,9,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,4,0,0,0,5,0,0,0,6,0,0,0,7,0,0,0,8,0,0,0,9,0,0,0,10,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,3,0,0,0,0,0,0,0,1,0,0,0,2,0,0,0,};
static unsigned char s_obj_key_buffer[102] = {208,50,0,0,1,0,2,0,3,0,4,0,5,0,6,0,7,0,8,0,9,0,10,0,11,0,12,0,13,0,14,0,15,0,16,0,17,0,18,0,19,0,20,0,21,0,22,0,23,0,24,0,25,0,26,0,27,0,28,0,29,0,30,0,31,0,32,0,33,0,34,0,35,0,36,0,37,0,38,0,39,0,40,0,41,0,42,0,43,0,44,0,45,0,46,0,47,0,48,0,49,0,};
static const SHShapeTableEntry s_obj_shape_table[] = {
  { .key_buffer_offset = 0, .num_props = 50 },
};

static const SHSrcLoc s_source_locations[] = {
  { .filename_idx = 50, .line = 0, .column = 0 },
};

static SHNativeFuncInfo s_function_info_table[] = {
  { .name_index = 53, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 54, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 55, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 56, .arg_count = 3, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 57, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 58, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 59, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 60, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 61, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 62, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 63, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 64, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 65, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 66, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 67, .arg_count = 4, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 68, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 69, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 70, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 71, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 72, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 73, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 74, .arg_count = 2, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 75, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
};
static const char s_ascii_pool[] = {
  'Y', 'G', 'N', 'o', 'd', 'e', 'N', 'e', 'w', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'F', 'r', 'e', 'e', 'R', 'e', 'c', 'u', 'r', 's', 'i', 'v', 'e', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'I', 'n', 's', 'e', 'r', 't', 'C', 'h', 'i', 'l', 'd', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'G', 'e', 't', 'C', 'h', 'i', 'l', 'd', 'C', 'o', 'u', 'n', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'R', 'e', 'm', 'o', 'v', 'e', 'C', 'h', 'i', 'l', 'd', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'G', 'e', 't', 'C', 'h', 'i', 'l', 'd', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'W', 'i', 'd', 't', 'h', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'H', 'e', 'i', 'g', 'h', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'F', 'l', 'e', 'x', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'J', 'u', 's', 't', 'i', 'f', 'y', 'C', 'o', 'n', 't', 'e', 'n', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'A', 'l', 'i', 'g', 'n', 'I', 't', 'e', 'm', 's', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'A', 'l', 'i', 'g', 'n', 'S', 'e', 'l', 'f', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 't', 'y', 'l', 'e', 'S', 'e', 't', 'F', 'l', 'e', 'x', 'D', 'i', 'r', 'e', 'c', 't', 'i', 'o', 'n', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'C', 'a', 'l', 'c', 'u', 'l', 'a', 't', 'e', 'L', 'a', 'y', 'o', 'u', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'G', 'e', 't', 'H', 'a', 's', 'N', 'e', 'w', 'L', 'a', 'y', 'o', 'u', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 'e', 't', 'H', 'a', 's', 'N', 'e', 'w', 'L', 'a', 'y', 'o', 'u', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'W', 'i', 'd', 't', 'h', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'H', 'e', 'i', 'g', 'h', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'L', 'e', 'f', 't', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'L', 'a', 'y', 'o', 'u', 't', 'G', 'e', 't', 'T', 'o', 'p', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'S', 'e', 't', 'I', 's', 'R', 'e', 'f', 'e', 'r', 'e', 'n', 'c', 'e', 'B', 'a', 's', 'e', 'l', 'i', 'n', 'e', '\0',
  'Y', 'G', 'N', 'o', 'd', 'e', 'I', 's', 'R', 'e', 'f', 'e', 'r', 'e', 'n', 'c', 'e', 'B', 'a', 's', 'e', 'l', 'i', 'n', 'e', '\0',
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
  'c', 'a', 'l', 'l', '_', '1', '4', '\0',
  'c', 'a', 'l', 'l', '_', '1', '5', '\0',
  'c', 'a', 'l', 'l', '_', '1', '6', '\0',
  'c', 'a', 'l', 'l', '_', '1', '7', '\0',
  'c', 'a', 'l', 'l', '_', '1', '8', '\0',
  'c', 'a', 'l', 'l', '_', '1', '9', '\0',
  'c', 'a', 'l', 'l', '_', '2', '0', '\0',
  'c', 'a', 'l', 'l', '_', '2', '1', '\0',
};
static const char16_t s_u16_pool[] = {
};
static const uint32_t s_strings[] = {0,9,2811728970,10,19,1353276296,30,17,781421224,48,19,779943180,68,17,2187927618,86,14,2302172033,101,19,2476209604,121,20,425657010,142,18,202944853,161,28,3437110449,190,24,3480175900,215,23,3254898680,239,27,1359157166,267,21,4213081591,289,21,3606202440,311,21,3120420113,333,20,1644763108,354,21,348134991,376,19,2156871111,396,18,2114269519,415,28,2405108628,444,25,1569555548,470,13,912080155,484,18,3496722288,503,15,159024786,519,16,842932080,536,21,3258094658,558,20,653823094,579,20,2353495813,600,16,2990982286,617,14,136956765,632,12,1007712525,645,11,3949044911,657,16,4064823126,674,13,330934669,688,14,3033071021,703,14,4135751597,718,15,2264172577,734,19,3544962926,754,18,160369061,773,18,3776085993,792,12,393259670,805,10,3404994504,816,21,1829559043,838,28,1221078259,867,18,3695874959,886,25,3122469146,912,18,1398179256,931,14,518187130,946,14,2508957191,961,0,0,962,10,4077459857,973,4,3840822292,978,6,615793799,985,6,3288097073,992,6,3288096192,999,6,3288095187,1006,6,3288094178,1013,6,3288093165,1020,6,3288092060,1027,6,3288091023,1034,6,3288090046,1041,6,3288089001,1048,6,3288087640,1055,7,3080834439,1063,7,3080843638,1071,7,3080844645,1079,7,3080845652,1087,7,3080846659,1095,7,3080839474,1103,7,3080840481,1111,7,3080841488,1119,7,3080842511,1127,7,3080818942,1135,7,3081893787,1143,7,3081894828,};
#define CREATE_THIS_UNIT sh_export_yoga
struct UnitData {
  SHUnit unit;
  SHSymbolID symbol_data[76];
  SHWritePropertyCacheEntry write_prop_cache_data[1];
  SHReadPropertyCacheEntry read_prop_cache_data[1];
  SHPrivateNameCacheEntry private_name_cache_data[0];
  SHCompressedPointer object_literal_class_cache[1];
};
SHUnit *CREATE_THIS_UNIT(void) {
  struct UnitData *unit_data = calloc(sizeof(struct UnitData), 1);
  *unit_data = (struct UnitData){.unit = {.index = &unit_index,.num_symbols =76, .num_write_prop_cache_entries = 1, .num_read_prop_cache_entries = 1, .ascii_pool = s_ascii_pool, .u16_pool = s_u16_pool,.strings = s_strings, .symbols = unit_data->symbol_data,.write_prop_cache = unit_data->write_prop_cache_data,.read_prop_cache = unit_data->read_prop_cache_data, .private_name_cache = unit_data->private_name_cache_data, .obj_key_buffer = s_obj_key_buffer, .obj_key_buffer_size = 102, .literal_val_buffer = s_literal_val_buffer, .literal_val_buffer_size = 202, .obj_shape_table = s_obj_shape_table, .obj_shape_table_count = 1, .object_literal_class_cache = unit_data->object_literal_class_cache, .source_locations = s_source_locations, .source_locations_size = 1, .unit_main = _0_global, .unit_main_info = &s_function_info_table[0], .unit_name = "sh_compiled" }};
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
