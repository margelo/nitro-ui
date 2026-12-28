"""Install one staged Release build, drive 64 composition-only cycles and print the report."""

import argparse
import base64
import json
from pathlib import Path
import plistlib
import re
import subprocess
import time

PACKAGE = "com.margelo.nitroui.example"


def output(*command):
    return subprocess.check_output(command, text=True, timeout=180).strip()


def run_ios(device, app):
    with (app / "Info.plist").open("rb") as stream:
        bundle = plistlib.load(stream)["CFBundleIdentifier"]
    subprocess.run(["xcrun", "simctl", "uninstall", device, bundle], check=False, capture_output=True)
    output("xcrun", "simctl", "install", device, str(app))
    try:
        data = Path(output("xcrun", "simctl", "get_app_container", device, bundle, "data"))
        result = data / "Documents/composition.json"
        output("xcrun", "simctl", "launch", device, bundle)
        deadline = time.monotonic() + 60
        while not result.exists():
            if time.monotonic() > deadline:
                raise TimeoutError("The app did not report within 60 seconds")
            time.sleep(0.2)
        return json.loads(result.read_text())
    finally:
        subprocess.run(["xcrun", "simctl", "uninstall", device, bundle], check=False, capture_output=True)


def run_android(serial, apk):
    adb = ["adb", "-s", serial]
    subprocess.run([*adb, "uninstall", PACKAGE], check=False, capture_output=True)
    output(*adb, "install", str(apk))
    try:
        activity = output(*adb, "shell", "cmd", "package", "resolve-activity", "--brief", PACKAGE).splitlines()[-1]
        output(*adb, "shell", "am", "start", "-W", "-n", activity)
        time.sleep(5)
        reply = output(*adb, "shell", "am", "broadcast", "-n", f"{PACKAGE}/.CompositionDriver")
        data = re.search(r'data="([^"]*)"', reply)
        if data is None:
            raise RuntimeError(f"No report from the app: {reply}")
        return json.loads(base64.b64decode(data.group(1)))
    finally:
        subprocess.run([*adb, "uninstall", PACKAGE], check=False, capture_output=True)


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("platform", choices=("ios", "android"))
parser.add_argument("device", help="Simulator UDID or adb serial. The app is installed and then removed.")
parser.add_argument("app", type=Path, help="The .app or .apk built from a staged checkout")
args = parser.parse_args()
report = (run_ios if args.platform == "ios" else run_android)(args.device, args.app)
print(json.dumps(report))
if report.get("error") or report.get("text") != "HANNO" or report.get("selectionNotifications", 0) <= 0:
    raise SystemExit("The composition workload did not run as expected")
