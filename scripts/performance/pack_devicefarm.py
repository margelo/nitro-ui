"""Package the Release comparison for an AWS Device Farm Android test host."""

import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from run import HERE, VARIANTS, describe_apks, write_json


DEVICE_FARM = HERE / "devicefarm"


def write_archive(stage, destination):
    with ZipFile(destination, "x") as archive:
        for path in sorted(stage.rglob("*")):
            if path.is_file():
                # Stable paths, modes and timestamps keep ZIPs reproducible across build directories.
                entry = ZipInfo(path.relative_to(stage).as_posix())
                mode = 0o755 if path.name == "launch" else 0o644
                entry.external_attr = (0o100000 | mode) << 16
                entry.compress_type = ZIP_DEFLATED
                with path.open("rb") as source, archive.open(entry, "w") as target:
                    shutil.copyfileobj(source, target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arm in VARIANTS:
        parser.add_argument("--" + arm, required=True, nargs=2, type=Path, metavar=("CHECKOUT", "APK"))
    parser.add_argument("--study", type=Path, default=DEVICE_FARM / "study.json")
    parser.add_argument("--output", type=Path, required=True, help="New test package ZIP")
    args = parser.parse_args()
    builds = {arm: getattr(args, arm) for arm in VARIANTS}
    arms = describe_apks(builds)
    if arms["baseline"]["ref"] != arms["candidate"]["ref"]:
        parser.error("The A/A calibration requires both APKs at the same Git revision")
    plan = json.loads(args.study.read_text())
    hashes = {arm: description["apkSha256"] for arm, description in arms.items()}
    if "apkSHA256" in plan and plan["apkSHA256"] != hashes:
        parser.error("The APKs differ from the registered study")
    plan["apkSHA256"] = hashes
    with TemporaryDirectory() as location:
        stage = Path(location)
        tests = stage / "tests"
        tests.mkdir()
        shutil.copyfile(DEVICE_FARM / "benchmark.py", tests / "test_performance.py")
        requirements = stage / "requirements.txt"
        shutil.copyfile(DEVICE_FARM / "requirements.txt", requirements)
        write_json(stage / "arms.json", arms)
        write_json(stage / "plan.json", plan)
        for name in ("run.py", "suite_sources.py", "install.py", "precision.py", "analyze.py"):
            shutil.copyfile(HERE / name, stage / name)
        for arm, (_, apk) in builds.items():
            shutil.copyfile(apk, stage / (arm + ".apk"))
        checkout = HERE.parent.parent
        subprocess.run(["bun", "build", "--compile", "--target=bun-linux-x64-baseline", "--no-compile-autoload-dotenv",
                        "--no-compile-autoload-bunfig", "scripts/performance/launch.ts", "--outfile", stage / "launch"],
                       cwd=checkout, check=True)
        subprocess.run([sys.executable, "-m", "pip", "--disable-pip-version-check", "download", "--no-deps",
                        "--only-binary=:all:", "--platform", "manylinux2014_x86_64", "--python-version", "3.12",
                        "--dest", stage / "wheelhouse", "-r", requirements], check=True)
        write_archive(stage, args.output)


if __name__ == "__main__":
    main()
