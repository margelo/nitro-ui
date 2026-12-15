"""Publish the exact UI verification fixture and extract bounded public media files."""

import hashlib
import io
import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path
from scenario import load_plan

API = "repos/margelo/nitro-ui"
PATH = ".github/workflows/review-runtime.yml"


def api(path, body=None):
    args = ["gh", "api", API + "/" + path]
    if body is not None:
        args.extend(["--method", "POST", "--input", "-"])
    return json.loads(
        subprocess.check_output(
            args, input=json.dumps(body).encode() if body is not None else None
        )
    )


def source(run_id):
    run = api("actions/runs/" + run_id)
    if (
        run["event"] != "workflow_dispatch"
        or run["head_branch"] != "triage-runtime"
        or run["path"] != PATH
        or run["head_repository"]["full_name"] != "margelo/nitro-ui"
    ):
        raise ValueError("Unrecognized device workflow")
    match = re.fullmatch(
        r"Runtime PR ([1-9][0-9]*) at ([a-f0-9]{40}) on ([a-f0-9]{40}) \((focus|launch|scenario|authored|experiment)\)(?: \[([0-9a-f]{64})\])?",
        run["display_title"],
    )
    if not match:
        raise ValueError("Invalid device run title")
    return run, match.groups()


def capture(run_id, platform, side):
    run, (_, _, _, profile, _) = source(run_id)
    if platform not in ("android", "ios") or side not in ("base", "head"):
        raise ValueError("Unknown platform or revision")
    attempt = run["run_attempt"]
    jobs = api(f"actions/runs/{run_id}/attempts/{attempt}/jobs?per_page=100")["jobs"]
    if not any(
        j["name"] == f"device ({side}, {platform})"
        and j["conclusion"] == "success"
        and j["runner_group_name"] == "GitHub Actions"
        for j in jobs
    ):
        return
    name = f"evidence-{platform}-{side}-{attempt}"
    data = api(f"actions/runs/{run_id}/artifacts?name={name}")["artifacts"]
    matches = [
        a
        for a in data
        if a["name"] == name
        and not a["expired"]
        and a["size_in_bytes"] <= 64 * 1024 * 1024
    ]
    if len(matches) != 1:
        raise ValueError("Missing device evidence")
    artifact_id = matches[0]["id"]
    raw = subprocess.check_output(
        ["gh", "api", f"{API}/actions/artifacts/{artifact_id}/zip"], timeout=120
    )
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        picture = (
            "autofocus.keyboardInset.png"
            if profile == "focus"
            and "autofocus.keyboardInset.png" in archive.namelist()
            else "final.png"
        )
        for entry, extension in [(picture, "png"), ("session.mp4", "mp4")]:
            info = archive.getinfo(entry)
            if info.file_size < 100 or info.file_size > 64 * 1024 * 1024:
                raise ValueError("Invalid media length")
            media = archive.read(info)
            if extension == "png" and not media.startswith(b"\x89PNG\r\n\x1a\n"):
                raise ValueError("Invalid screenshot")
            if extension == "mp4" and media[4:8] != b"ftyp":
                raise ValueError("Invalid recording")
            Path(f"{platform}-{side}.{extension}").write_bytes(media)


def fixture(run_id):
    run, (number, head, base, profile, plan_id) = source(run_id)
    if profile not in ("focus", "authored", "experiment"):
        return
    jobs = api(
        f"actions/runs/{run_id}/attempts/{run['run_attempt']}/jobs?per_page=100"
    )["jobs"]
    if profile == "focus" and not any(
        j["name"].startswith("device (")
        and j["conclusion"] == "success"
        and j["runner_group_name"] == "GitHub Actions"
        for j in jobs
    ):
        return
    harness = run["head_sha"]
    # The parent records the reviewed source. The new tree contains only the trusted fixture and driver.
    files = []
    directory = api(f"contents/.github/runtime-review?ref={harness}")
    blobs = {
        entry["name"]: entry["sha"] for entry in directory if entry["type"] == "file"
    }
    names = ["device.py"]
    ref = f"triage-repro/{number}-{head[:12]}-{harness[:8]}"
    app = "FocusProbe.tsx"
    setup = ""
    if profile in ("authored", "experiment"):
        name = f"authored-test-{run['run_attempt']}"
        artifacts = api(f"actions/runs/{run_id}/artifacts?name={name}")["artifacts"]
        if len(artifacts) != 1 or artifacts[0]["expired"] or artifacts[0]["size_in_bytes"] > 65536:
            raise ValueError("Missing authored test from input verification")
        artifact_id = artifacts[0]["id"]
        raw = subprocess.check_output(["gh", "api", f"{API}/actions/artifacts/{artifact_id}/zip"], timeout=60)
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            info = archive.getinfo("scenario.json")
            if info.file_size > 60000:
                raise ValueError("Oversized test plan")
            wire = archive.read(info).decode()
        ref += "-" + plan_id
        if profile == "experiment":
            digest = hashlib.sha256(wire.encode()).hexdigest()
            if digest != plan_id:
                raise ValueError("Experiment source differs from the verified input")
            plan = json.loads(wire)
            names = ["experiment.py"]
            files.append({"path":"experiment.json", "mode":"100644", "type":"blob", "content":wire})
            for item in plan["files"]:
                path = Path(item["path"])
                if path.is_absolute() or not path.parts or ".." in path.parts or ".git" in path.parts:
                    raise ValueError("Invalid fixture path")
                files.append({"path":"files/"+str(path), "mode":"100644", "type":"blob", "content":item["content"]})
            for step in ("setup", "command"):
                files.append({"path":step+".sh", "mode":"100644", "type":"blob", "content":plan[step]})
        else:
            plan = load_plan(wire, plan_id, profile)
            app = "App.tsx"
            for path, content in [(app, plan["app"]), ("scenario.json", wire)]:
                files.append({"path": path, "mode": "100644", "type": "blob", "content": content})
            setup = f'Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID={plan_id}`. '
            names.append("scenario.py")
    else:
        names.append(app)
    if profile != "experiment" and "still.swift" in blobs:
        names.append("still.swift")
    for name in names:
        files.append(
            {"path": name, "mode": "100644", "type": "blob", "sha": blobs[name]}
        )
    title = "Reviewer-authored device check" if profile == "authored" else "Text input device check"
    instructions = f"""# {title}

The parent of this evidence commit is the tested head `{head}` from PR #{number}. The comparison used `{base}`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example {head}
cp {app} ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. {setup}Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE {profile} {head}` with `android` or `ios` and the target device ID. To compare the base, repeat against `{base}`.

[Builds and device logs]({run["html_url"]}).
"""
    if profile == "experiment":
        instructions = f"""# Reproduce the review experiment

The reviewer ran the same files and commands against base `{base}` and head `{head}`.
In a disposable checkout with the same toolchain as the [test jobs]({run["html_url"]}), run:

```sh
git worktree add --detach ../test-head {head}
python3 experiment.py experiment.json ../test-head {head} {plan_id} head.json
git worktree add --detach ../test-base {base}
python3 experiment.py experiment.json ../test-base {base} {plan_id} base.json
```
"""
    files.append(
        {
            "path": "README.md",
            "mode": "100644",
            "type": "blob",
            "content": instructions,
        }
    )
    tree = api("git/trees", {"tree": files})["sha"]
    refs = api("git/matching-refs/heads/" + ref)
    for row in refs:
        if row["ref"] == "refs/heads/" + ref:
            existing = api("git/commits/" + row["object"]["sha"])
            if existing["tree"]["sha"] != tree or existing["parents"][0]["sha"] != head:
                raise ValueError("Existing reproduction branch has other work")
            return
    commit = api(
        "git/commits",
        {
            "message": f"test: reproduce the {profile} check for PR #{number}",
            "tree": tree,
            "parents": [head],
        },
    )
    api("git/refs", {"ref": "refs/heads/" + ref, "sha": commit["sha"]})


if __name__ == "__main__":
    if sys.argv[1] == "capture":
        capture(*sys.argv[2:])
    elif sys.argv[1] == "fixture":
        fixture(sys.argv[2])
    else:
        raise ValueError("Unknown publication mode")
