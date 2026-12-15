"""Replay a review experiment in a disposable checkout, with no repository or model credentials."""

import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path


def run_step(script, root, env, name):
    tail = ""
    with tempfile.TemporaryFile() as output:
        print(f"Starting {name}", flush=True)
        process = subprocess.run(
            ["bash", "-eu", "-o", "pipefail", "-c", script],
            cwd=root, env=env, stdout=output, stderr=subprocess.STDOUT, check=False,
        )
        length = output.tell()
        output.seek(max(0, length - 12000))
        tail = output.read().decode(errors="replace")
    for line in tail.splitlines():
        print(f"| {line}", flush=True)
    print(f"{name} exited {process.returncode}", flush=True)
    return {"exit": process.returncode, "tail": tail}


def main():
    source, checkout, revision, digest, output = sys.argv[1:]
    wire = Path(source).read_bytes()
    if len(wire) > 60000 or hashlib.sha256(wire).hexdigest() != digest:
        raise ValueError("Experiment differs from its reviewed inputs")
    plan = json.loads(wire)
    root = Path(checkout).resolve(strict=True)
    actual = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    if actual != revision:
        raise ValueError("Checkout differs from the requested revision")
    for item in plan["files"]:
        path = Path(item["path"])
        if path.is_absolute() or ".." in path.parts or ".git" in path.parts or not path.parts:
            raise ValueError("Expected a repository-relative test file")
        target = root / path
        if target.resolve() != target:
            raise ValueError("Test files cannot traverse symlinks")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(item["content"], encoding="utf-8")
    keep = ("PATH", "JAVA_HOME", "ANDROID_HOME", "ANDROID_SDK_ROOT", "DEVELOPER_DIR", "TMPDIR", "LANG")
    env = {key: os.environ[key] for key in keep if key in os.environ}
    evidence = root / ".review-evidence"
    evidence.mkdir(exist_ok=True)
    env["EVIDENCE_DIR"] = str(evidence)
    with tempfile.TemporaryDirectory() as home:
        env.update(HOME=home, CI="true", GIT_TERMINAL_PROMPT="0")
        setup = run_step(plan["setup"], root, env, "setup")
        result = {"revision": revision, "plan_id": digest, "setup": setup, "test": None}
        if setup["exit"] == 0:
            result["test"] = run_step(plan["command"], root, env, "test")
    Path(output).write_text(json.dumps(result), encoding="utf-8")


if __name__ == "__main__":
    main()
