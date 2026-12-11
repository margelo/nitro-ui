# 2026-12-11: allocation and garbage collection in the typed slice

Hermes `563b73fc86` with `hermes-patches/` applied (`+patched`), variant `01-hot-fields-first` unless a row
says otherwise. Samsung Galaxy S10 5G, pinned to its two fastest cores (`--cpus c0`). Times are main thread
CPU time in ms for 60 rounds of 1,000 items, median of interleaved runs. Every build in every table passed
the correctness check and printed the same checksums as the untyped build.

The phone heats from 36 to 57 °C within 90 seconds of pinned runs and then throttles. Runs are interleaved,
so rows of one table compare; medians of different tables do not. Differences under about 2% are not
resolved.

## Summary

| change | mount | remount | where it lives |
|---|---|---|---|
| fill the slots of a new object once (`0002`) | -3% | -3% | Hermes patch, part of `+patched` now |
| fiber with 18 fields instead of 22 (`03-lean-fiber`) | -3% | -2% | reconciler, measurement only |
| `OccupancyTarget` 0.25 instead of 0.5 | -6% | 0 to -2% | runtime configuration, costs heap size |
| no old generation collection during the mounts (large `InitHeapSize`) | -9% | not applicable | runtime configuration |
| the same plus `AllocInYoung=false` (whole segment promotion) | -21% | not applicable | runtime configuration, startup only |
| whole segment promotion switched on per mount | -11% to -15% | 0 at a steady 20 MB heap | needs a Hades API, experiment only |

## 1. `new Fiber` initializes its fields more than once

`_sh_new_typed_object_with_buffer` (`createObjectFromBuffer` in `lib/VM/StaticH.cpp`) wrote every slot
three times in effect: `JSObject::create` fills the slots with the empty value, the literal buffer was then
written slot by slot through `JSObject::setNamedSlotValueUnsafe` (a bounds decision and a write barrier
per slot), and the constructor stores all 22 fields again.

`hermes-patches/0002-fill-literal-object-slots-once.patch` replaces the second pass. When the object has
no more properties than `JSObject::maxYoungGenAllocationPropCount()`, `JSObject::create` has just allocated
the object and its property storage together in the young generation and nothing in between allocates.
The buffer is then written straight to the slot addresses, with no barrier, under a `NoAllocScope`. Larger
objects, whose storage can be allocated on its own, keep the old path. The path is shared by typed and
untyped object literals of a native unit.

| build | mount | remount |
|---|---|---|
| typed, patch 0001 | 600 | 564 |
| typed, patches 0001 and 0002 | 580 (-3.3%) | 548 (-2.8%) |

15 interleaved runs of each scenario alone. Two runs of the whole benchmark (9 interleaved runs each) gave
591 to 566 and 598 to 587 on mount, 562 to 545 and 566 to 552 on remount. The other scenarios did not
change, and neither did the untyped build (668 and 681 on mount, 627 and 634 on remount).

In a `simpleperf` profile of remount the function went from 7.6% to 4.8% of the process's samples.

What is left: the function still fills the slots from the buffer, and the constructor still writes them
again. Dropping the buffer fill needs the compiler to prove that the constructor assigns every field
before the object can be seen by the collector, which is a `shermes` change and was not tried. Skipping the
empty fill in `JSObject::create` is worth at most the 1.5% that `JSObject::create` and
`resizeWithinCapacity` show in the profile.

Collector stress check after the change, on the phone and on the Mac, typed and untyped: same checksums
with `--gc-occupancy=0.15 --gc-init-heap-mb=1`, with `--gc-occupancy=0.9` and with
`--gc-alloc-in-young=0`.

## 2. What a mount allocates

One mount of 1,000 items allocates 3,966 KB on the Mac build measured here (3,873 KB on the phone).
3,605 KB of it (91%) is still alive after the mount. Counted with a heap walk before and after 10 mounts
(an experiment only function in the VM, not part of the patch).

| what | objects per mount | KB | share | who decides |
|---|---|---|---|---|
| fibers: 80 byte object plus 144 byte property storage | 7,010 | 1,570 | 39.6% | reconciler |
| hook state: `Hook`, `UpdateQueue`, pending array, `MemoState`, dispatch closure and its environment | 2,000 hooks | 536 | 13.5% | reconciler |
| host instances `{ id }` of the benchmark's counting host | 6,006 | 480 | 12.1% | host |
| props objects | 5,005 | 400 | 10.1% | app and `jsx` |
| elements that stay referenced (4 of 5 per item) | 4,004 | 320 | 8.1% | `jsx` |
| arrays the app creates: children, dependency lists | 2,002 | 224 | 5.7% | app |
| strings: labels, values, keys | 2,999 | 72 | 1.8% | app |
| not retained: the element each component returns, the array `useState` returns, closures passed to `useMemo` | | 361 | 9.1% | app, `jsx`, reconciler |

- The reconciler decides 53% (fibers and hook state). The app and `jsx` decide about 26%, the host 12%.
- Every plain object costs 80 bytes whatever its property count up to six: a one property props object
  and a five property element are the same size. So the number of objects matters, not their fields.
- A component with one `useState` and one `useMemo` costs 536 bytes of hook state next to its 224 byte
  fiber: two `Hook` objects, the queue, the pending array and its storage, the memo pair, and the dispatch
  closure with its environment.

## 3. Fiber size

A fiber is two heap cells: an 80 byte `JSObject` with six slots and a property storage with a 16 byte
header and one slot per remaining field.

| fiber | fields | bytes | allocated per mount (phone) | mount | remount |
|---|---|---|---|---|---|
| `01-hot-fields-first` | 22 | 224 | 3,873 KB | 580 | 548 |
| `03-lean-fiber` | 18 | 192 | 3,654 KB (-5.7%) | 562 (-3.1%) | 538 (-1.8%) |

15 interleaved runs of each scenario alone, both `typed+patched`. `03-lean-fiber` is `01` without
`elementType`, `ref`, `dependencies` and `mode`, which this slice never reads. A real reconciler needs them,
so the variant only measures the price of 32 bytes per fiber. Three runs of the whole benchmark did not
agree on the sign of the difference (1.06x, 1.06x and 0.95x on mount), so 2 to 3% is at the edge of what
the phone resolves. The update scenarios allocate no fibers for existing items and did not change.

A fiber in one cell was not built. `HERMESVM_DIRECT_PROPERTY_SLOTS` is a constant in
`include/hermes/VM/sh_config.h`, not a build option, and it sizes every object. With 22 direct slots a
fiber would be one 208 byte cell (16 bytes less), and each of the about 22,000 other objects of a mount
would grow from 80 to 208 bytes: about 2.8 MB more per mount on top of 3.9 MB. A per class number of direct
slots would need a change to the object layout in Hermes. With patch 0001 the second cell costs one more
pointer load per access to a field past the sixth, 16 bytes, and one more cell to copy.

## 4. Collector configuration

How Hades sizes things (`lib/VM/gcs/HadesGC.cpp`):

- The young generation is one heap segment, 4 MB (`HERMESVM_LOG_HEAP_SEGMENT_SIZE=22`, a CMake option).
  Only a fraction of it is used: `ygSizeFactor_` starts at 0.5 (2 MB), grows 10% after a young collection
  that took under 10 ms and shrinks 10% after one over 20 ms, between 0.25 and 1.0. A mount's young
  collection takes 3.3 ms here, so the young generation is at 4 MB after eight collections. There is no
  `GCConfig` option for it.
- An old generation collection starts when the old generation's allocated bytes pass `ogThreshold_` times
  its target size. The target starts at `InitHeapSize` minus one segment (28 MB with the default 32 MB) and
  the threshold at 0.75, so the first one starts after about 21 MB have been promoted. After each
  collection the target moves toward live bytes divided by `OccupancyTarget` (default 0.5).
- `AllocInYoung=false` starts the runtime in a mode where a full young generation segment is handed to
  the old generation as it is, without copying, and a new segment becomes the young generation. Nothing is
  collected while it is on. It ends at the first old generation collection, or at
  `HermesInternal.ttiReached()` with `RevertToYGAtTTI=true`.

`nitro-ui-runtime` builds its `RuntimeConfig` without a `GCConfig`, so all of these are at their defaults.

Whole benchmark, 7 interleaved runs (`host` options, see `host.cpp`):

| configuration | mount | remount | update-all | update-one | reorder |
|---|---|---|---|---|---|
| typed+patched, defaults | 575 | 550 | 1057 | 739 | 981 |
| `--gc-occupancy=0.25` | 543 | 539 | 1011 | 743 | 962 |
| `--gc-occupancy=0.75` | 599 | 571 | 1153 | 831 | 1029 |
| `--gc-init-heap-mb=256` | 553 | 554 | 1065 | 739 | 957 |
| `--gc-alloc-in-young=0` | 573 | 552 | 1063 | 756 | 1030 |

CPU time per round in ms, main thread and whole process (the difference is the collector's background
thread), 5 interleaved runs:

| configuration | mount main | mount process | remount main | remount process | update-all main | update-all process |
|---|---|---|---|---|---|---|
| defaults | 9.65 | 15.07 | 9.07 | 13.29 | 6.99 | 7.90 |
| occupancy 0.25 | 9.07 | 11.68 | 9.07 | 11.17 | 6.77 | 6.77 |
| occupancy 0.75 | 10.10 | 15.55 | 9.43 | 15.40 | 7.34 | 9.24 |
| initial heap 256 MB | 8.83 | 9.92 | 9.07 | 13.90 | 6.81 | 6.81 |

Each scenario alone, 5 interleaved runs. An initial heap of 1024 MB means no old generation collection
runs at all; it is here to show what those collections cost, not as a setting to ship.

| scenario | configuration | ms | main per round | process per round | young collection per round | heap at the end |
|---|---|---|---|---|---|---|
| mount | defaults | 565 | 9.42 | 14.76 | 3.4 | 236 MB |
| mount | initial heap 1024 MB | 513 | 8.55 | 8.55 | 3.2 | 236 MB |
| mount | initial heap 1024 MB, `--gc-alloc-in-young=0` | 446 | 7.43 | 7.43 | 0.3 | 260 MB |
| mount | promotion switched on per mount (experiment) | 505 | 8.42 | 15.22 | 0.3 | 260 MB |
| mount | the same, initial heap 1024 MB | 438 | 7.30 | 7.30 | 0.3 | 260 MB |
| remount | defaults | 541 | 9.02 | 10.80 | 3.3 | 20 MB |
| remount | initial heap 1024 MB | 511 | 8.52 | 8.52 | 3.2 | 236 MB |
| remount | promotion switched on per mount (experiment) | 551 | 9.18 | 11.13 | 2.6 | 24 MB |
| remount | the same, initial heap 1024 MB | 446 | 7.43 | 7.44 | 0.3 | 260 MB |
| update-all | defaults | 1129 | 7.53 | 8.29 | 1.2 | 20 MB |
| update-all | occupancy 0.25 | 1049 | 6.99 | 7.31 | 1.1 | 32 MB |
| update-all | initial heap 256 MB | 1043 | 6.95 | 6.95 | 1.2 | 132 MB |
| update-all | initial heap 1024 MB | 1038 | 6.92 | 6.92 | 1.2 | 132 MB |

The mount scenario keeps all 60 trees alive, which is why its heap ends at 236 MB.

What this says:

- The copy of a mounted tree out of the young generation is 3.3 ms of the 9.4 ms a mount takes on the main
  thread (35%). Whole segment promotion removes it: 0.3 ms.
- A running old generation collection costs the main thread 5 to 9%: mount 565 to 513, remount 541 to 511,
  update-all 1129 to 1038 when none runs. It also costs 1 to 5 ms of background CPU per round.
- `OccupancyTarget` 0.25 makes those collections rarer: mount -6%, update-all -3% to -7%, remount 0 to -2%,
  and 14 to 22% less CPU for the process. The price is an old generation sized at four times the live data
  instead of twice. 0.75 is slower in every scenario (4 to 9%).
- `InitHeapSize` only matters until the first old generation collection. A value that keeps 0.75 of it
  above the heap the app has after startup keeps the collector off the startup path: mount -4% to -9%, and
  a third less CPU for the process.
- `AllocInYoung=false` alone does nothing here (573 against 575), because the first old generation
  collection ends the mode after 21 MB. Together with an initial heap that is large enough it is the
  largest single change measured: mount 565 to 446 (-21%). It only helps the first mounts after startup,
  and what dies young in that phase (9% of a mount) stays until the next old generation collection.
- Switching the promotion on around each mount was tried with an experiment only switch in the VM (not in
  the patch, the diff is kept outside the repository). Mount: -11% with the default heap, -15% without old
  generation collections. Remount at a steady 20 MB heap: nothing, because the switch has to stay off
  while a compaction is pending, and there almost always is one when each round frees the previous tree.

Not measured: a larger young generation (`HERMESVM_LOG_HEAP_SEGMENT_SIZE=23`), which needs both VM builds
rebuilt. Everything a mount allocates survives, so it would halve the number of young collections and not
the bytes copied.

## 5. Allocating fibers in the old generation

The earlier experiment (fibers allocated with `LongLived::Yes`) made mount 2.3x slower on the Mac. A
profile of remount with that build (`sample`, main thread, Mac):

| where | with pretenured fibers | without |
|---|---|---|
| waiting for `gcMutex_` (`__psynch_mutexwait`) | 16.4% | 0 |
| waking the collector thread and lock slow paths | 4.7% | 0 |
| typed stores that leave the generated code, and the snapshot barrier | 12.9% | 3.2% |
| `HadesGC::allocLongLived`, the allocation itself | 1.4% | 0 |
| young collection: copying and scanning (`forwardCell`, `SlotVisitor`) | 16.1% | 31.3% |

- It is the lock. Every long lived allocation pauses the background thread and takes `gcMutex_`
  (`ensureBackgroundTaskPaused`), twice per fiber. While an old generation collection is marking, the
  background thread holds that mutex and has to be asked to yield each time.
- It is not the free list. The old generation already allocates by carving from one chunk
  (`OldGen::alloc`, `FreelistCell::carve`), and that, with the cell head it records for card scanning and
  the mark bit it sets during a collection, is the 1.4%.
- The second cost is the write barrier. The constructor's 22 stores now go into an old object. During
  marking each one leaves the generated code for the snapshot barrier.
- The young collection shrinks but does not go away: everything else a mount allocates is still copied,
  and the fibers point at young props, elements and host instances, so their cards are dirtied and
  scanned.

What Hades would need for this to pay off:

1. An old generation allocation buffer owned by the main thread: reserve a chunk under the lock once, then
   bump allocate in it without the lock.
2. The buffer allocated black: its mark bits set when it is reserved, as the young generation's are, so
   the marker and the sweeper leave it alone until it is retired.
3. Initializing stores that skip the snapshot barrier. A slot that has never held a pointer has nothing
   to record.

Even then it moves only the fibers (40% of a mount) and adds card scanning for them. Whole segment
promotion (section 4) removes the whole copy with code Hades already has and takes no lock per object. A
way to switch it on for a burst of allocation is the smaller change to ask Hermes for.

The profile is from the Mac. The pretenuring build was not run on the phone.
