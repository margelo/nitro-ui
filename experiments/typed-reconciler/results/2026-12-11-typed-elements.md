# 2026-12-11: typing elements, hooks and host calls

Apple silicon Mac, 7 interleaved runs, fastest run in ms. Another build was loading the machine, so medians
were noisy; the fastest runs were stable to a few percent. Speedup is against the first row.

| variant | config | mount | update-all | update-one | reorder |
|---|---|---|---|---|---|
| 00-react-field-order | untyped (ships today) | 236 | 436 | 657 | 503 |
| 00-react-field-order | typed | 214 (1.10x) | 356 (1.22x) | 456 (1.44x) | 423 (1.19x) |
| 00-react-field-order | typed + both inline patches | 202 (1.17x) | 330 (1.32x) | 428 (1.54x) | 404 (1.25x) |
| 01-hot-fields-first | untyped | 236 (1.00x) | 432 (1.01x) | 590 (1.11x) | 430 (1.17x) |
| 01-hot-fields-first | typed | 205 (1.15x) | 353 (1.24x) | 389 (1.69x) | 351 (1.43x) |
| 01-hot-fields-first | typed + both inline patches | 199 (1.19x) | 323 (1.35x) | 372 (1.77x) | 334 (1.51x) |
| 02-typed-elements-hooks-host | untyped | 230 (1.03x) | 423 (1.03x) | 589 (1.12x) | 418 (1.20x) |
| 02-typed-elements-hooks-host | typed | 215 (1.10x) | 369 (1.18x) | 397 (1.65x) | 346 (1.45x) |
| 02-typed-elements-hooks-host | typed + both inline patches | 210 (1.12x) | 341 (1.28x) | 387 (1.70x) | 338 (1.49x) |

Variant 02 types the element (a class instead of an object read through `any`), the fiber's hook list, and
binds host config functions once. It is no faster than 01.

Main-thread profile of 01 with both patches:

| scenario | reconciler code | typed store calls | untyped helpers | VM objects and calls | GC | app bytecode | system |
|---|---|---|---|---|---|---|---|
| mount | 6% | 8% | 3% | 14% | 26% | 7% | 36% |
| update-all | 18% | 11% | 9% | 21% | 18% | 15% | 7% |
| update-one | 59% | 29% | 7% | 1% | 3% | 0% | 1% |
| reorder | 28% | 17% | 6% | 18% | 17% | 8% | 6% |

What is left is not type information. The remaining typed store calls are stores of pointers and of `any`
values (`_sh_prstore_indirect`, `_sh_prstore_direct_object`, `_sh_prstore_direct`), which go through the VM
for the garbage collector's write barrier. Replacing them with plain writes crashes in the collector, so
the barrier cannot be skipped, only inlined inside Hermes. The rest is allocation, garbage collection, the
app's own bytecode and calls between the two.

Typed code cannot hand an array literal to untyped code that destructures it: `const [a, b] = useState()`
fails with "iterator method is not callable". The hooks return `Array.of(...)` for that reason.
