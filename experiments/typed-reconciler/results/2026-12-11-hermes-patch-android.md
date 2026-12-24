# 2026-12-11: Hermes patch, export getters and a native app, on an Android device

Hermes `563b73fc86` (the pin after #1369). Samsung Galaxy S10 5G (SM-G977B, Android 12), pinned to its two
fastest cores (`--cpus c0`), 7 interleaved runs. Times are main thread CPU time in ms, median of 7; the
fastest run is within 3% of the median in almost every cell. Speedup is against the first row.

| variant | config | mount | remount | update-all | update-one | reorder |
|---|---|---|---|---|---|---|
| 00-react-field-order | untyped (ships today) | 697 | 664 | 1366 | 1451 | 1336 |
| 00-react-field-order | untyped+plain-exports | 661 (1.05x) | 628 (1.06x) | 1277 (1.07x) | 1458 (1.00x) | 1267 (1.05x) |
| 00-react-field-order | typed | 634 (1.10x) | 608 (1.09x) | 1287 (1.06x) | 1230 (1.18x) | 1202 (1.11x) |
| 00-react-field-order | typed+patched | 609 (1.14x) | 580 (1.14x) | 1065 (1.28x) | 810 (1.79x) | 1058 (1.26x) |
| 00-react-field-order | typed+patched+plain-exports | 563 (1.24x) | 546 (1.22x) | 989 (1.38x) | 827 (1.75x) | 955 (1.40x) |
| 00-react-field-order | typed+patched+plain-exports+native-app | 497 (1.40x) | 486 (1.37x) | 843 (1.62x) | 818 (1.77x) | 922 (1.45x) |
| 01-hot-fields-first | untyped | 694 (1.00x) | 646 (1.03x) | 1337 (1.02x) | 1363 (1.06x) | 1302 (1.03x) |
| 01-hot-fields-first | untyped+plain-exports | 662 (1.05x) | 625 (1.06x) | 1260 (1.08x) | 1365 (1.06x) | 1246 (1.07x) |
| 01-hot-fields-first | typed | 639 (1.09x) | 615 (1.08x) | 1235 (1.11x) | 949 (1.53x) | 1190 (1.12x) |
| 01-hot-fields-first | typed+patched | 600 (1.16x) | 566 (1.17x) | 1054 (1.30x) | 767 (1.89x) | 1022 (1.31x) |
| 01-hot-fields-first | typed+patched+plain-exports | 557 (1.25x) | 534 (1.24x) | 972 (1.41x) | 743 (1.95x) | 945 (1.41x) |
| 01-hot-fields-first | typed+patched+plain-exports+native-app | 487 (1.43x) | 478 (1.39x) | 820 (1.67x) | 840 (1.73x) | 865 (1.54x) |

`remount` renders a fresh tree after releasing the previous one, so the heap stays at a steady size. `mount`
keeps every tree alive.

On the device, types alone are worth less than on the Mac (1.06x to 1.18x with React's field order). The
patch is what makes typed stores cheap: with it the same code is 1.14x to 1.79x faster than today's build.
Field order no longer matters much once slots past the sixth are read and written inline.

Where the time goes on the device (`simpleperf`, 01-hot-fields-first, share of CPU samples of the process):

| scenario | build | reconciler code | typed helpers | untyped helpers | VM objects and calls | GC main thread | GC background thread | app bytecode |
|---|---|---|---|---|---|---|---|---|
| remount | untyped | 11% | 0% | 11% | 23% | 20% | 13% | 9% |
| remount | typed+patched+plain-exports | 11% | 9% | 2% | 15% | 26% | 16% | 9% |
| update-all | untyped | 30% | 1% | 13% | 19% | 12% | 9% | 9% |
| update-all | typed+patched+plain-exports | 33% | 7% | 4% | 12% | 15% | 12% | 10% |
| update-one | untyped | 63% | 0% | 27% | 7% | 1% | 0% | 1% |
| update-one | typed+patched+plain-exports | 94% | 0% | 1% | 1% | 1% | 0% | 1% |

## The write barrier

`hermes-patches/0001-inline-typed-property-access.patch` inlines the store and the two fast paths of the
Hades write barrier into the generated code: the object is in the young generation, or it is old and no old
generation collection is marking or compacting (then a young pointer only needs its card dirtied). In
update-one, which only walks and writes fibers, the typed store helpers went from 29% of main thread time
(Mac profile, before the patch) to under 1%. The stores that still leave the generated code (`_sh_prstore_indirect`, `_sh_prstore_direct`,
`snapshotWriteBarrierInternal`, about 6% of update-all) happen while the old generation is being marked,
when the collector has to see the value that is overwritten. update-all allocates about 1.5 MB per round without a pause,
so an old generation collection is running most of the time in this benchmark. An app that updates in bursts
would see less of it.

## Allocation and garbage collection

Per round (one render of 1,000 items), typed or not:

| scenario | allocated | young collections | young collection time on the device |
|---|---|---|---|
| mount, remount | 3.87 MB | 1.0 | 6.5 to 8.3 ms |
| update-all | 1.46 MB | 0.4 | 1.6 ms |
| reorder | 1.51 MB | 0.4 | 1.4 ms |
| update-one | 1.4 KB | 0 | 0 |

- The young generation is 4 MB, a mount allocates 3.9 MB, and everything a mount allocates stays alive. So
  each mount costs one young collection that copies the whole tree into the old generation. That copy is
  most of the collector's main thread share above. Types do not change it.
- A fiber is 224 bytes in two heap cells (an 80 byte object with six slots, plus 144 bytes for the other 16
  fields). Fibers are about 40% of what a mount allocates.
- Allocating fibers directly in the old generation skips the copy, but made mount 2.3x slower on the Mac.
  `2026-12-11-allocation-gc.md` shows why: every such allocation takes the collector's lock. The experiment
  is not part of the patch.
- `new Fiber(...)` writes every field more than once: `_sh_new_typed_object_with_buffer` fills all 22 slots
  from a literal buffer with the field defaults, then the constructor stores them again. That function is 8
  to 10% of remount. `0002-fill-literal-object-slots-once.patch`, added after these runs, makes the first
  fill cheaper; see `2026-12-11-allocation-gc.md`.

## The app's bytecode and calls into the reconciler

- Rolldown exports every binding of a CommonJS chunk through a getter. `reconciler.jsx(...)` in the app is
  then a property lookup Hermes cannot cache plus a call of the getter, for every element. Exporting plain
  properties (`+plain-exports`) is 5 to 8% faster in today's untyped build on every scenario that renders
  elements, and 6 to 11% on top of the patched typed build. The real release bundle is different in the part that matters: the app
  gets `jsx` from `require_framework.require_jsx_runtime()`, an object with plain properties, so only reads
  such as `require_framework.View` go through a getter (74 getters at chunk level in the example app). A
  bundler change that removes them (branch `hannojg/plain-framework-exports-bc1b4c`) takes a read from 17 ns
  to 2 ns, but a paired run of the example app shows no measurable difference.
- `+native-app` compiles the app with `shermes` too. It is 12 to 19% faster than bytecode on mount, remount
  and update-all, and no faster where the app's own code does not run (update-one). This is the ceiling for
  anything that makes the app's bytecode or the calls between the two units cheaper.
- `try`/`catch` setup (`sigsetjmp`) is 3% of the untyped build's time.
