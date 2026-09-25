#!/usr/bin/env python3
"""Build the real HybridFunction and a renamed baseline in one macOS Hermes benchmark."""

import argparse
from pathlib import Path
import re
import subprocess
import sys


def output(command):
    return subprocess.check_output(command, text=True).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline-ref", required=True, help="Git revision before the HybridFunction change")
    parser.add_argument("--hermes-package", type=Path, help="react-nitro-hermes package with initialized Hermes sources")
    parser.add_argument("--hermes-objects", type=Path, required=True, help="Directory containing the release Hermes*.o products")
    parser.add_argument("--iterations", type=int, default=1000000)
    parser.add_argument("--rounds", type=int, default=15)
    parser.add_argument("--debug", action="store_true", help="Enable Nitro debug checks (Hermes remains the supplied release build)")
    parser.add_argument("--sanitize", action="store_true", help="Instrument the harness and Nitro with ASan/UBSan")
    parser.add_argument("--test-only", action="store_true", help="Run correctness checks without timing")
    args = parser.parse_args()
    if sys.platform != "darwin":
        parser.error("This build script links the macOS SwiftPM Hermes products")
    if args.iterations <= 0 or args.rounds <= 0:
        parser.error("iterations and rounds must be positive")

    bench = Path(__file__).resolve().parent
    repo = bench.parents[1]
    configuration = ("debug" if args.debug else "release") + ("-sanitized" if args.sanitize else "")
    build = bench / ".build" / configuration
    build.mkdir(parents=True, exist_ok=True)
    nitro = repo / "packages/nitro-modules/Sources/NitroModulesCxx"
    apple = repo / "packages/nitro-modules/Sources/NitroModulesAppleCxx"
    hermes = (args.hermes_package or repo / "packages/react-nitro-hermes").resolve()
    objects = args.hermes_objects.resolve()
    names = ["Hermes", "HermesVM", "HermesLLVH", "HermesJSI", "HermesDTOA", "HermesIntl", "HermesZip", "HermesRuntimeTypeInfo"]
    for name in names:
        if not (objects / (name + ".o")).is_file():
            parser.error(f"Missing {objects / (name + '.o')}")
    if not (hermes / "hermes/API/hermes/hermes.h").is_file():
        parser.error("Initialize the Hermes submodule or supply --hermes-package")

    header = "packages/nitro-modules/Sources/NitroModulesCxx/include/NitroModulesCxx/HybridFunction.hpp"
    baseline = output(["git", "-C", str(repo), "show", f"{args.baseline_ref}:{header}"])
    baseline = re.sub(r"\bHybridFunction\b", "BaselineHybridFunction", baseline)
    baseline, replacements = re.subn(r"enum class FunctionKind\s*\{[^}]+\};", "", baseline)
    if replacements != 1:
        parser.error("Unsupported baseline header: expected one FunctionKind declaration")
    (build / "BaselineHybridFunction.hpp").write_text('#include <NitroModulesCxx/HybridFunction.hpp>\n' + baseline + "\n")

    compiler = output(["xcrun", "--find", "clang++"])
    sdk = output(["xcrun", "--sdk", "macosx", "--show-sdk-path"])
    command = [compiler, "-std=c++20", "-O3", "-DDEBUG" if args.debug else "-DNDEBUG", "-fblocks", "-isysroot", sdk]
    if args.sanitize:
        command += ["-fsanitize=address,undefined", "-fno-sanitize-recover=all", "-fno-omit-frame-pointer", "-g"]
    for include in [build, nitro / "include", apple / "include", hermes / "hermes/API", hermes / "hermes/API/jsi",
                    hermes / "hermes/public", hermes / "Generated/include"]:
        command.append("-I" + str(include))
    command += [str(bench / "Benchmark.cpp"), str(bench / "Fixtures.cpp")]
    command += [str(nitro / (name + ".cpp")) for name in [
        "HybridObject", "HybridObjectPrototype", "HybridNitroModulesProxy", "HybridObjectRegistry", "BoxedHybridObject",
        "ArrayBuffer", "JSICache", "Dispatcher", "CommonGlobals", "PropNameIDCache", "NitroTypeInfo",
    ]]
    command += [str(apple / (name + ".cpp")) for name in ["ThreadUtils", "UIThreadDispatcher", "NitroLogger"]]
    command += [str(objects / (name + ".o")) for name in names]
    command += ["-framework", "Foundation", "-framework", "CoreFoundation", "-o", str(build / "benchmark")]
    environment = [output([compiler, "--version"]), output(["sysctl", "-n", "machdep.cpu.brand_string"]),
                   "macOS " + output(["sw_vers", "-productVersion"]),
                   "baseline " + output(["git", "-C", str(repo), "rev-parse", args.baseline_ref]),
                   "candidate HEAD " + output(["git", "-C", str(repo), "rev-parse", "HEAD"]),
                   "candidate sources include working-tree changes", "Hermes JIT disabled", " ".join(command)]
    (build / "environment.txt").write_text("\n".join(environment) + "\n")
    print(f"Building in {build}", file=sys.stderr)
    subprocess.run(command, check=True)
    run = [str(build / "benchmark")]
    run += ["--test-only"] if args.test_only else [str(args.iterations), str(args.rounds)]
    result = subprocess.run(run, check=True, stdout=subprocess.PIPE, text=True)
    if not args.test_only:
        (build / "results.csv").write_text(result.stdout)
        print(result.stdout, end="")


if __name__ == "__main__":
    main()
