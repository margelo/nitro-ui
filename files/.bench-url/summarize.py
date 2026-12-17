import json, math, statistics, sys

rows = [json.loads(line) for line in open(sys.argv[1])]
rows = [r for r in rows if r["phase"] == "measurement"]
names = ["url-append", "url-read", "url-record"]
by = {}
for r in rows:
    for w in r["report"]["windows"]:
        if w["name"] in names:
            by.setdefault((w["name"], r["variant"]), {})[r["pair"]] = w["threadCpuMs"]
print("\nHermes-thread CPU time per workload window (Release, iOS Simulator)")
print("| workload | arm | n | median ms | min ms | max ms |")
for n in names:
    for arm in ("baseline", "candidate"):
        v = list(by[(n, arm)].values())
        print(f"| {n} | {arm} | {len(v)} | {statistics.median(v):.3f} | {min(v):.3f} | {max(v):.3f} |")
print("\nPaired change (median of per-pair log ratios, candidate vs baseline)")
for n in names:
    b, c = by[(n, "baseline")], by[(n, "candidate")]
    pairs = sorted(set(b) & set(c))
    ratios = [math.log(c[p] / b[p]) for p in pairs]
    print(f"{n}: {100 * math.expm1(statistics.median(ratios)):+.2f}% over {len(pairs)} pairs")
