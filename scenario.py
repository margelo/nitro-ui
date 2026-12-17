"""Translate the reviewed plan into literal, app-scoped UI checks."""

import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

LABEL = re.compile(r"[A-Za-z0-9][A-Za-z0-9 .,'’()_/+:-]{0,79}")


def load_plan(text, plan_id, profile):
    digest = hashlib.sha256(text.encode()).hexdigest()
    if len(text) > 36000 or digest != plan_id:
        raise ValueError("UI plan fingerprint differs")
    plan = json.loads(text)
    fields = {"hypothesis", "steps"}
    if profile == "authored":
        fields.add("app")
    if not isinstance(plan, dict) or set(plan) != fields:
        raise ValueError("Invalid UI plan")
    if profile == "authored" and not isinstance(plan["app"], str):
        raise ValueError("Expected TSX test source")
    steps = plan["steps"]
    if not isinstance(steps, list) or not 1 <= len(steps) <= 8:
        raise ValueError("Expected one to eight UI steps")
    for i, step in enumerate(steps):
        if (
            set(step) != {"action", "label"}
            or not isinstance(step["label"], str)
            or not LABEL.fullmatch(step["label"])
        ):
            raise ValueError("Expected a literal UI label")
        allowed = (
            {"visible", "hidden"}
            if i == len(steps) - 1
            else {"tap", "scroll_to", "visible"}
        )
        if step["action"] not in allowed:
            raise ValueError("Unsupported UI action")
    if steps[-1]["action"] == "hidden" and not any(step["action"] == "visible" for step in steps[:-1]):
        raise ValueError("A hidden assertion needs a visible landmark")
    return plan


def flow(path, app, steps):
    commands = []
    for step in steps:
        selector = {"text": re.escape(step["label"])}
        action = step["action"]
        if action == "scroll_to":
            commands.append(
                {
                    "scrollUntilVisible": {
                        "element": selector,
                        "direction": "DOWN",
                        "timeout": 8000,
                    }
                }
            )
        else:
            command = {
                "tap": "tapOn",
                "visible": "assertVisible",
                "hidden": "assertNotVisible",
            }[action]
            commands.append({command: selector})
    # JSON values on each YAML list item keep selectors literal. No scripts or external flows are accepted.
    data = (
        "appId: "
        + json.dumps(app)
        + "\n---\n"
        + "\n".join("- " + json.dumps(command) for command in commands)
        + "\n"
    )
    path.write_text(data)


def exercise(device, app, out):
    plan = load_plan(os.environ["UI_PLAN"], os.environ["PLAN_ID"], os.environ["PROFILE"])
    steps = plan["steps"]
    (out / "scenario.json").write_text(json.dumps(plan, indent=2))
    env = {
        k: v
        for k, v in os.environ.items()
        if not any(
            w in k
            for w in ("TOKEN", "KEY", "SECRET", "PASSWORD", "GITHUB_", "ACTIONS_")
        )
    }
    env["MAESTRO_CLI_NO_ANALYTICS"] = "1"
    for name, part in [("navigation", steps[:-1]), ("assertion", steps[-1:])]:
        if not part:
            continue
        definition = out / (name + ".yaml")
        flow(definition, app, part)
        command = [
            "maestro",
            "--device",
            device,
            "test",
            "--test-output-dir",
            str(out.parent / ("maestro-" + name)),
            str(definition),
        ]
        try:
            result = subprocess.run(
                command,
                env=env,
                check=False,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                timeout=120,
            )
        except subprocess.TimeoutExpired as error:
            output = (error.stdout or b"").decode(errors="replace")
            (out / (name + ".log")).write_text(output[-8000:] + "\nMaestro timed out.\n")
            return "unobserved"
        output = result.stdout.decode(errors="replace")
        (out / (name + ".log")).write_text(output[-8000:])
        if result.returncode:
            if name == "assertion" and "Assertion is false" in output:
                return "fail"
            return "unobserved"
    return "pass"


if __name__ == "__main__":
    plan = load_plan(os.environ["UI_PLAN"], os.environ["PLAN_ID"], "authored")
    target = Path(sys.argv[1])
    if target.is_symlink() or not target.is_file():
        raise ValueError("Expected a regular example App.tsx")
    target.write_text(plan["app"], encoding="utf-8")
