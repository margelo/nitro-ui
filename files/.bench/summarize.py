import json, statistics, sys
rows = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
for arm in ("baseline", "candidate"):
    rs = [r for r in rows if r["arm"] == arm and not r["warmup"]]
    ok = [r["report"] for r in rs if isinstance(r.get("report"), dict) and "textNotifications" in r["report"]]
    print(f"\n== {arm}: {len(ok)}/{len(rs)} valid measured samples (64 mark/unmark cycles = 128 composition changes each) ==")
    for r in rs:
        print("  ", json.dumps(r.get("report")), r.get("stderr", "")[-300:])
    if ok:
        t = [o["textNotifications"] for o in ok]
        s = [o["selectionNotifications"] for o in ok]
        c = [o["mainThreadCpuMs"] for o in ok]
        print(f"  textNotifications per run: {t}")
        print(f"  selectionNotifications per run: {s}")
        print(f"  mainThreadCpuMs per run: {[round(x, 2) for x in c]} (median {statistics.median(c):.2f} ms; context only)")
        print(f"  final text values: {sorted(set(o.get('text') for o in ok))}")
