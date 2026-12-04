#!/usr/bin/env python3
"""Regenerate Hermes configuration, builtins, typed-library data, and header links."""

import json
import os
from pathlib import Path
import subprocess

PACKAGE = Path(__file__).resolve().parents[1]
SOURCE = PACKAGE / "hermes"
BUILD = PACKAGE / ".build/hermes-cmake"
GENERATED = PACKAGE / "Generated"


def write_if_changed(destination, content):
    content = "\n".join(line.rstrip() for line in content.splitlines()) + "\n"
    destination.parent.mkdir(parents=True, exist_ok=True)
    if not destination.exists() or destination.read_text() != content:
        destination.write_text(content)


def main():
    version = json.loads((SOURCE / "npm/hermes-compiler/package.json").read_text())["version"]
    subprocess.run([
        "cmake", "-S", str(SOURCE), "-B", str(BUILD), "-G", "Ninja",
        "-DCMAKE_BUILD_TYPE=Release", "-DHERMES_APPLE_TARGET_PLATFORM=macosx",
        "-DHERMES_ENABLE_TEST_SUITE=OFF", "-DHERMES_ENABLE_INTL=ON",
        "-DHERMES_ALLOW_BOOST_CONTEXT=0", "-DHERMES_ENABLE_DEBUGGER=OFF",
        "-DHERMES_SLOW_DEBUG=OFF", f"-DHERMES_RELEASE_VERSION={version}",
    ], check=True)
    subprocess.run([
        "cmake", "--build", str(BUILD), "--target", "shermes",
        "lib/InternalJavaScript/InternalBytecode.js", "ExtensionsBytecodeInclude",
        "TypedLibInclude", "--parallel", "10",
    ], check=True)

    GENERATED.mkdir(exist_ok=True)
    # A relative input keeps source locations independent of the checkout path.
    subprocess.run([
        str(BUILD / "bin/shermes"), "-O", "-g0", "-w", "-emit-c",
        "-exported-unit=internal_unit", "-o", str(GENERATED / "internal_unit.c"),
        "InternalBytecode.js",
    ], cwd=BUILD / "lib/InternalJavaScript", check=True)
    generated_files = {
        "external/llvh/include/llvh/Config/config.h": "llvh/Config/config.h",
        "external/llvh/include/llvh/Config/llvm-config.h": "llvh/Config/llvm-config.h",
        "lib/config/libhermesvm-config.h": "libhermesvm-config.h",
        "API/hermes/extensions/ExtensionsBytecode.inc": "ExtensionsBytecode.inc",
        "lib/TypedLib/TypedLib.inc": "TypedLib.inc",
        "lib/TypedLib/TypedLanguage.inc": "TypedLanguage.inc",
    }
    for original, relative in generated_files.items():
        destination = GENERATED / "include" / relative
        content = (BUILD / original).read_text()
        # Apple's feature checks differ only for libxar between macOS and iOS.
        if relative == "llvh/Config/config.h":
            content = content.replace(
                "#define HAVE_LIBXAR 1",
                "#include <TargetConditionals.h>\n#if TARGET_OS_OSX\n#define HAVE_LIBXAR 1\n#endif",
            )
        # LLVM uses this for host reporting. Don't bake in the generator's CPU/OS.
        if relative == "llvh/Config/llvm-config.h":
            content = "\n".join(
                '#if defined(__aarch64__)\n#define LLVM_HOST_TRIPLE "aarch64-apple-darwin"\n'
                '#elif defined(__x86_64__)\n#define LLVM_HOST_TRIPLE "x86_64-apple-darwin"\n'
                '#else\n#error Unsupported Apple architecture\n#endif'
                if line.startswith("#define LLVM_HOST_TRIPLE") else line
                for line in content.splitlines()
            ) + "\n"
        write_if_changed(destination, content)

    # Export the actual upstream headers, without maintaining copies of them.
    public = PACKAGE / "Modules/Hermes/hermes"
    public.mkdir(parents=True, exist_ok=True)
    links = {public / "Public": SOURCE / "public/hermes/Public"}
    links.update({public / header.name: header for header in (SOURCE / "API/hermes").glob("*.h")})
    links[PACKAGE / "Modules/HermesJSI/jsi"] = SOURCE / "API/jsi/jsi"
    for link, original in links.items():
        relative = os.path.relpath(original, link.parent)
        if link.is_symlink() and os.readlink(link) == relative:
            continue
        if link.is_symlink():
            link.unlink()
        link.symlink_to(relative)
    print(f"Updated configuration headers, JavaScript builtins, and header links for Hermes {version}.")


if __name__ == "__main__":
    main()
