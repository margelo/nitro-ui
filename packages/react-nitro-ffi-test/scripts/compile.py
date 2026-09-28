#!/usr/bin/env python3
"""Build the pinned shermes compiler and regenerate the FFI module's C source."""

import json
from pathlib import Path
import subprocess

SCRIPT_PATH = Path(__file__)
SCRIPT = SCRIPT_PATH.resolve()
PACKAGE = SCRIPT.parents[1]
PACKAGES = PACKAGE.parent
HERMES_PACKAGE = PACKAGES / "react-nitro-hermes"
HERMES_SOURCE = HERMES_PACKAGE / "hermes"
BUILD = HERMES_PACKAGE / ".build/hermes-cmake"
OUTPUT = PACKAGE / "Sources/HermesFFITest/add.generated.c"


def main():
    version_file = HERMES_SOURCE / "npm/hermes-compiler/package.json"
    version_text = version_file.read_text()
    version_data = json.loads(version_text)
    version = version_data["version"]

    hermes_source_path = str(HERMES_SOURCE)
    build_path = str(BUILD)
    configure_command = [
        "cmake", "-S", hermes_source_path, "-B", build_path, "-G", "Ninja",
        "-DCMAKE_BUILD_TYPE=Release", "-DHERMES_APPLE_TARGET_PLATFORM=macosx",
        "-DHERMES_ENABLE_TEST_SUITE=OFF", "-DHERMES_ENABLE_INTL=ON",
        "-DHERMES_ALLOW_BOOST_CONTEXT=0", "-DHERMES_ENABLE_DEBUGGER=OFF",
        "-DHERMES_SLOW_DEBUG=OFF", f"-DHERMES_RELEASE_VERSION={version}",
    ]
    subprocess.run(configure_command, check=True)
    build_command = [
        "cmake", "--build", build_path, "--target", "shermes", "--parallel", "10",
    ]
    subprocess.run(build_command, check=True)

    compiler = BUILD / "bin/shermes"
    compiler_path = str(compiler)
    output_path = str(OUTPUT)
    # Keep source paths stable in generated output. Xcode compiles this C for
    # the selected device/simulator architecture using the pinned VM headers.
    compile_command = [
        compiler_path, "-typed", "-parse-flow", "-O", "-g0", "-emit-c",
        "-exported-unit=react_nitro_ffi_test",
        "-o", output_path, "src/add.ts",
    ]
    subprocess.run(compile_command, cwd=PACKAGE, check=True)
    print(f"Generated {OUTPUT} with Hermes {version}.")


if __name__ == "__main__":
    main()
