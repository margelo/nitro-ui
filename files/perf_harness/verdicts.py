import importlib.util, json, os, subprocess, sys, tempfile
from pathlib import Path

root = Path.cwd()
report_path = root / "scripts/performance/scenarios/report.py"
spec = importlib.util.spec_from_file_location("report", report_path)
report = importlib.util.module_from_spec(spec)
spec.loader.exec_module(report)

evidence = Path(os.environ.get("EVIDENCE_DIR") or tempfile.mkdtemp())
evidence.mkdir(parents=True, exist_ok=True)

PATTERNS = {
    "zero": [0.0] * 32,
    "spread": [-2.0 + i * 0.35 for i in range(32)],   # inconclusive, upper bound > +5%
    "regress": [8.0 + i * 0.1 for i in range(32)],    # whole interval > +5%
}

def build(folder, overrides):
    lease = "lease-1"
    rows = []
    for pair in range(1, 65):
        block = (pair - 1) // 2
        first = "baseline" if pair % 2 else "candidate"
        second = "candidate" if first == "baseline" else "baseline"
        for position, variant in ((1, first), (2, second)):
            m = {}
            for name in report.PRIMARY:
                if name == report.JANK:
                    continue
                value = 1000.0
                if variant == "candidate":
                    value *= 1 + PATTERNS[overrides.get(name, "zero")][block] / 100
                m[name] = value
            m["scrollTotalFrames"] = 100
            m["scrollJankyFrames"] = 0
            m["scrollDroppedReports"] = 0
            m[report.JANK] = 0.0
            rows.append({"session": lease, "pair": pair, "position": position, "variant": variant, "metrics": m})
    (folder / "raw.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
    (folder / "session.json").write_text(json.dumps({
        "pairs": 64, "adaptive": False, "finished": True, "completedPairs": 64,
        "lease": lease, "first": "baseline"}))

head_like = "mmkvCycles" not in report.BOUNDED and "imagesElapsedMs" not in report.BOUNDED
side_ok = ("within regression limits", 0) if head_like else ("needs review", 4)

cases = [
    ("all_zero", {}, ("within regression limits", 0)),
    ("mmkvCycles_spread", {"mmkvCycles": "spread"}, side_ok),
    ("imagesElapsedMs_spread", {"imagesElapsedMs": "spread"}, side_ok),
    ("both_spread", {"mmkvCycles": "spread", "imagesElapsedMs": "spread"}, side_ok),
    ("mmkvCycles_regress", {"mmkvCycles": "regress"}, ("regression", 2)),
    ("imagesElapsedMs_regress", {"imagesElapsedMs": "regress"}, ("regression", 2)),
    ("mmkvInstructions_spread", {"mmkvInstructions": "spread"}, ("needs review", 4)),
    ("textInputElapsedMs_spread", {"textInputElapsedMs": "spread"}, ("needs review", 4)),
    ("imagesProcessCpuMs_spread", {"imagesProcessCpuMs": "spread"}, ("within regression limits", 0)),
]

print(f"primary={len(report.PRIMARY)} head_like={head_like}")
print("BOUNDED=" + ",".join(report.BOUNDED))
failures = 0
log = {}
for label, overrides, (want_verdict, want_exit) in cases:
    folder = Path(tempfile.mkdtemp(prefix=label + "-"))
    build(folder, overrides)
    result = report.analyze(folder)
    proc = subprocess.run([sys.executable, str(report_path), str(folder), "--markdown", "--require-non-regression"],
                          capture_output=True, text=True)
    (evidence / f"{label}.md").write_text(proc.stdout + proc.stderr)
    detail = {n: (round(result["metrics"][n]["lowerPct"], 2), round(result["metrics"][n]["upperPct"], 2), result["metrics"][n]["classification"]) for n in overrides}
    ok = result["verdict"] == want_verdict and proc.returncode == want_exit
    failures += not ok
    log[label] = {"verdict": result["verdict"], "exit": proc.returncode, "unresolved": result["unresolved"], "detail": detail}
    print(f"{'PASS' if ok else 'FAIL'} {label}: verdict={result['verdict']!r} exit={proc.returncode} unresolved={result['unresolved']} {detail} (want {want_verdict!r}/{want_exit})")
(evidence / "verdicts.json").write_text(json.dumps(log, indent=2))
print(f"{len(cases) - failures}/{len(cases)} cases as expected")
sys.exit(1 if failures else 0)
