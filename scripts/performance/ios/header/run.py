"""Capture one iOS header-collapse Release sample using the pinned SDK timing window."""
import argparse
import json
import os
from pathlib import Path
import signal
import subprocess
import time
import uuid

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("device")
parser.add_argument("bundle")
parser.add_argument("output", type=Path)
parser.add_argument("--no-video", action="store_true", help="Skip recordings and screenshots during paired repetitions")
parser.add_argument("--touch", action="store_true", help="Drive eight real native drags with agent-device")
parser.add_argument("--agent-device", help="Agent simulator name, defaulting to its UDID")
args = parser.parse_args()
args.output.parent.mkdir(parents=True, exist_ok=True)
sample = str(uuid.uuid4())
def simctl(*arguments, **kwargs):
    return subprocess.check_output(["xcrun", "simctl", *arguments], text=True, **kwargs).strip()
data = Path(simctl("get_app_container", args.device, args.bundle, "data"))
result_path = data / "Documents" / f"nitro-perf-{sample}.json"
environment = dict(os.environ, SIMCTL_CHILD_NITRO_PERF_SAMPLE=sample, SIMCTL_CHILD_NITRO_PERF_TOUCH="1" if args.touch else "0")
session = "nitro-header-" + sample
agent_environment = dict(os.environ, AGENT_DEVICE_SESSION=session, AGENT_DEVICE_STATE_DIR="/tmp/" + session,
    AGENT_DEVICE_IOS_RUNNER_IDLE_STOP_MS="1", AGENT_DEVICE_DAEMON_IDLE_TIMEOUT_MS="1000")
def agent(*arguments):
    subprocess.run(["agent-device", *arguments, "--session", session], env=agent_environment, check=True, timeout=90)
video = None
try:
    if args.touch:
        agent("open", args.bundle, "--platform", "ios", "--device", args.agent_device or args.device)
    if not args.no_video:
        video = subprocess.Popen(["xcrun", "simctl", "io", args.device, "recordVideo", str(args.output.with_suffix(".mp4"))], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    launch = simctl("launch", "--terminate-running-process", args.device, args.bundle, env=environment)
    pid = int(launch.rsplit(":", 1)[1])
    deadline = time.monotonic() + 60
    if args.touch:
        ready = data / "Documents" / f"nitro-perf-ready-{sample}"
        while not ready.exists():
            os.kill(pid, 0)
            if time.monotonic() > deadline:
                raise TimeoutError("Touch fixture did not become ready")
            time.sleep(0.1)
        agent("swipe", "200", "600", "200", "500", "1500", "--count", "8", "--pause-ms", "200", "--pattern", "ping-pong")
        (data / "Documents" / f"nitro-perf-finish-{sample}").touch()
        deadline = time.monotonic() + 60
    while not result_path.exists():
        try:
            os.kill(pid, 0)
        except ProcessLookupError:
            raise RuntimeError(f"Benchmark process {pid} exited before reporting") from None
        if time.monotonic() > deadline:
            raise TimeoutError("Header fixture did not report within 60 seconds")
        time.sleep(0.1)
    report = json.loads(result_path.read_text())
    args.output.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")
    if report.get("error") or report.get("verified") is not True:
        raise ValueError(f"Header fixture failed: {report}")
    for key, expected in {"sample": sample, "processId": pid, "workload": "header-collapse", "thread": "main", "rows": 64, "touchDriven": args.touch, "drags": 8 if args.touch else 0, "countersAvailable": False}.items():
        if report.get(key) != expected:
            raise ValueError(f"Unexpected {key}: {report}")
    if type(report.get("frames")) is not int or report["frames"] <= 0 or (not args.touch and report["frames"] != 384):
        raise ValueError(f"Invalid frame count: {report}")
    for name in ("elapsedNs", "threadCpuNs"):
        if type(report["metrics"][name]) is not int or report["metrics"][name] <= 0:
            raise ValueError(f"Invalid timing: {report}")
    if not args.no_video:
        simctl("io", args.device, "screenshot", str(args.output.with_suffix(".png")))
    print(json.dumps(report))
finally:
    try:
        if video is not None:
            video.send_signal(signal.SIGINT)
            try:
                video.communicate(timeout=30)
            except subprocess.TimeoutExpired:
                video.kill()
                video.communicate(timeout=5)
                raise
    finally:
        try:
            if args.touch:
                subprocess.run(["agent-device", "close", "--session", session], env=agent_environment, check=False, timeout=30)
        finally:
            subprocess.run(["xcrun", "simctl", "terminate", args.device, args.bundle], check=False, timeout=30)
