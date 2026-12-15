"""Two independent Release calibrations on the physical Android phone attached to this job."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

import pytest


PACKAGE = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def device():
    from run import output, write_json

    directory = Path(os.environ["DEVICEFARM_LOG_DIR"]) / "performance"
    directory.mkdir()
    for filename in ("plan.json", "arms.json"):
        shutil.copyfile(PACKAGE / filename, directory / filename)

    # The dedicated test host has one ADB device. AWS also reports a physical device identifier.
    serial = output(["adb", "get-serialno"])
    adb = ["adb", "-s", serial]
    properties = {}
    for key in ("ro.product.cpu.abi", "ro.hardware", "ro.build.fingerprint", "ro.product.model",
                "ro.kernel.qemu", "ro.boot.qemu", "ro.product.manufacturer", "ro.build.version.sdk"):
        properties[key] = output([*adb, "shell", "getprop", key])
    provider = {}
    for key in ("PROJECT_ARN", "RUN_ARN", "JOB_NUMBER", "DEVICE_ARN", "DEVICE_UDID", "DEVICE_NAME", "DEVICE_OS_VERSION"):
        provider[key] = os.environ["DEVICEFARM_" + key]
    write_json(directory / "device.json", {"aws": provider, "adbSerial": serial, "properties": properties})
    if properties["ro.product.cpu.abi"] != "arm64-v8a":
        raise ValueError("The paired Release APKs require arm64-v8a")
    if properties["ro.kernel.qemu"] == "1" or properties["ro.boot.qemu"] == "1":
        raise ValueError("AWS job attached an emulator")
    return serial, provider, directory


@pytest.mark.parametrize(("trial_id", "name"), [("A/A", "aa"), ("positive-control", "control")], ids=["aa", "control"])
def test_release_performance(device, trial_id, name):
    from precision import PrecisionPlan
    from run import run_experiment, sha256

    serial, provider, root = device
    study = json.loads((PACKAGE / "plan.json").read_text())
    arms = json.loads((PACKAGE / "arms.json").read_text())
    plan = PrecisionPlan(max_pairs=study["maxPairsPerTrial"], target_pp=study["targetRadiusPp"],
                         equivalence_pp=study["equivalenceBandPp"])
    if plan.looks != study["looks"]:
        raise ValueError("Packaged runner and registered precision plan disagree")
    if arms["baseline"]["fixtureSha256"] != arms["candidate"]["fixtureSha256"]:
        raise ValueError("Arms use different workloads")
    trial = next(item for item in study["arms"] if item["trial"] == trial_id)
    apks = {}
    for arm, description in arms.items():
        apk = PACKAGE / (arm + ".apk")
        expected = study["apkSHA256"][arm]
        if description["apkSha256"] != expected or sha256(apk) != expected:
            raise ValueError(f"{arm} APK differs from the registered artifact")
        apks[arm] = apk
        description["readPasses"] = trial[arm + "ReadPasses"]

    session = f'{provider["RUN_ARN"]}/job-{provider["JOB_NUMBER"]}/{name}'
    directory = root / name
    try:
        run_experiment(arms, apks, serial=serial, session=session, device=provider["DEVICE_UDID"], directory=directory,
                       first=trial["first"], max_pairs=plan.max_pairs, adaptive=True, plan=plan, launcher=[PACKAGE / "launch"])
        with (directory / "report.md").open("x") as report:
            subprocess.run([sys.executable, PACKAGE / "analyze.py", "--session", directory / "session.json",
                            directory / "raw.jsonl"], stdout=report, check=True)
    finally:
        if directory.is_dir():
            shutil.make_archive(str(directory), "zip", root_dir=root, base_dir=name)
