"""Print '<runtime id> <device type id>' for the newest available iOS runtime, preferring iPhone 17."""
import json
import subprocess

runtimes = json.loads(subprocess.check_output(["xcrun", "simctl", "list", "runtimes", "-j"], timeout=600))["runtimes"]
ios = [r for r in runtimes if r.get("isAvailable") and (r.get("platform") == "iOS" or r.get("name", "").startswith("iOS"))]
if not ios:
    raise SystemExit("No available iOS simulator runtime")
ios.sort(key=lambda r: tuple(int(x) for x in r["version"].split(".") if x.isdigit()))
best = ios[-1]
types = [t["identifier"] for t in best.get("supportedDeviceTypes", [])]
if not types:
    types = [t["identifier"] for t in json.loads(subprocess.check_output(["xcrun", "simctl", "list", "devicetypes", "-j"], timeout=600))["devicetypes"]]
phones = [t for t in types if ".iPhone-" in t]
preferred = "com.apple.CoreSimulator.SimDeviceType.iPhone-17"
choice = preferred if preferred in phones else phones[-1]
print(best["identifier"], choice)
