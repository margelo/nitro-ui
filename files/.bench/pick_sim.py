import json, subprocess
rt = json.loads(subprocess.check_output(["xcrun", "simctl", "list", "runtimes", "-j"]))["runtimes"]
ios = [r for r in rt if r.get("platform") == "iOS" and r.get("isAvailable")]
if not ios:
    raise SystemExit("No available iOS runtime")
runtime = ios[-1]
types = runtime.get("supportedDeviceTypes", [])
phones = [t for t in types if t.get("productFamily") == "iPhone" or t["name"].startswith("iPhone")]
pick = next((t for t in phones if t["name"] == "iPhone 17 Pro"), phones[-1] if phones else None)
if pick is None:
    raise SystemExit("No iPhone device type")
print(pick["identifier"], runtime["identifier"], pick["name"], runtime["version"], sep="|")
