import json, subprocess, sys

runtimes = json.loads(subprocess.check_output(["xcrun", "simctl", "list", "runtimes", "-j"], text=True))["runtimes"]
ios = [r for r in runtimes if r.get("platform") == "iOS" and r.get("isAvailable")]
if not ios:
    sys.exit("no available iOS simulator runtime")
ios.sort(key=lambda r: tuple(int(x) for x in r["version"].split(".")))
runtime = ios[-1]
types = [t["identifier"] for t in runtime.get("supportedDeviceTypes", []) if "iPhone" in t["identifier"]]
preferred = "com.apple.CoreSimulator.SimDeviceType.iPhone-17"
device_type = preferred if preferred in types else types[-1]
print(runtime["identifier"], device_type)
