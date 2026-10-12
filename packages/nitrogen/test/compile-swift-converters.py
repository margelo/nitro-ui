#!/usr/bin/env python3
"""Build and run the native SwiftConverter fixture with Xcode's Swift toolchain.

Run after bun install and bun run --cwd packages/nitro-modules build:
  DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
    python3 packages/nitrogen/test/compile-swift-converters.py
"""
from pathlib import Path
import json
import subprocess
import tempfile

root = Path(__file__).resolve().parents[3]
fixture = Path(__file__).parent / "fixtures/swift-converter"
bridge = root / "packages/nitro-modules-swift-bridge"
hermes = root / "packages/react-nitro-hermes"
subprocess.run(["xcrun", "swift", "build", "--package-path", str(bridge)], check=True)
subprocess.run(["xcrun", "swift", "build", "--package-path", str(hermes), "--target", "Hermes"], check=True)
build = bridge / ".build/out"
products = build / "Products/Debug"
hermes_products = hermes / ".build/out/Products/Debug"
module_maps = build / "Intermediates.noindex/GeneratedModuleMaps"
sdk = subprocess.check_output(["xcrun", "--show-sdk-path"], text=True).strip()

def compile_fixture(fixture, work, module_name):
    work.mkdir(exist_ok=True)
    generated = work / "generated"
    subprocess.run(["bun", str(root / "packages/nitrogen/src/index.ts"), "--out", str(generated)], cwd=fixture, check=True)
    (work / "module.modulemap").write_text(
        f'module {module_name}AppleCxx {{ header "{generated}/ios/{module_name}-Swift-Cxx-Bridge.hpp" requires cplusplus export * }}'
    )
    includes = [
        root / "packages/nitro-modules/Sources/NitroModulesCxx/include",
        root / "packages/nitro-modules/Sources/NitroModulesAppleCxx/include",
        root / "packages/react-nitro-hermes/hermes/API/jsi",
        bridge / "Sources/NitroModulesSwiftBridge/include",
        generated / "shared/c++", generated / "ios", generated / "ios/c++",
        work, module_maps,
    ]
    swift = ["xcrun", "swiftc", "-swift-version", "5", "-cxx-interoperability-mode=default",
             "-Xcc", "-std=c++20", "-Xcc", "-DDEBUG=1", "-Xcc", "-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_DEBUG",
             "-Xfrontend", "-clang-header-expose-decls=has-expose-attr-or-stdlib",
             "-sdk", sdk, "-I", str(products)]
    for module in ["NitroModulesCxx", "NitroModulesAppleCxx", "CSimdUTF"]:
        swift += ["-Xcc", f"-fmodule-map-file={module_maps}/{module}.modulemap"]
    swift += ["-Xcc", f"-fmodule-map-file={root}/packages/react-nitro-hermes/Modules/HermesJSI/module.modulemap"]
    swift += ["-Xcc", f"-fmodule-map-file={work}/module.modulemap"]
    for include in includes:
        swift += ["-I", str(include)]
    sources = sorted((generated / "ios/swift").glob("*.swift"))
    native = fixture / "NativeCounter.swift"
    if native.exists():
        sources.append(native)
    subprocess.run(swift + ["-parse-as-library", "-module-name", module_name, "-emit-module",
                           "-emit-module-path", str(work / f"{module_name}.swiftmodule"),
                           "-emit-clang-header-path", str(work / f"{module_name}-Swift.h"),
                           "-emit-object", "-whole-module-optimization", "-o", str(work / f"{module_name}.o")]
                   + [str(s) for s in sources], check=True)
    cpp = ["xcrun", "clang++", "-std=c++20", "-DDEBUG=1", "-isysroot", sdk, "-Wno-nullability-extension",
           "-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_DEBUG"]
    for include in includes:
        cpp += ["-I", str(include)]
    cpp_sources = sorted((generated / "ios/c++").glob("*.cpp"))
    cpp_sources += sorted((generated / "shared/c++").glob("*.cpp"))
    cpp_sources += [generated / f"ios/{module_name}-Swift-Cxx-Bridge.cpp"]
    objects = [work / f"{module_name}.o"]
    for index, source in enumerate(cpp_sources):
        obj = work / f"source{index}.o"
        subprocess.run(cpp + ["-c", str(source), "-o", str(obj)], check=True)
        objects.append(obj)
    return objects, swift, cpp, generated


with tempfile.TemporaryDirectory(prefix="nitrogen-swift-converters-") as temporary:
    work = Path(temporary)
    objects, swift, cpp, generated = compile_fixture(fixture, work / "primary", "InteropTest")
    # The same structural types in another module must coexist in one executable
    # without duplicate converter symbols or conflicting Swift wrapper types.
    other_fixture = work / "other-fixture"
    other_fixture.mkdir()
    (other_fixture / "node_modules").symlink_to(root / "packages/nitrogen/node_modules")
    config = json.loads((fixture / "nitro.json").read_text())
    config["ios"]["iosModuleName"] = "OtherTest"
    config["cxxNamespace"] = ["othertest"]
    (other_fixture / "nitro.json").write_text(json.dumps(config))
    (other_fixture / "Other.nitro.ts").write_text("""
import type { HybridObject } from 'nitro-modules'
export interface Other extends HybridObject<{ ios: 'swift' }> {
  record(value: Record<string, number>): Record<string, number>
  variant(value: string | number): string | number
  bufferVariant(value: ArrayBuffer | string): ArrayBuffer | string
}
""")
    other_objects, _, other_cpp, other_generated = compile_fixture(other_fixture, work / "other", "OtherTest")
    other_test = work / "other-test.cpp"
    other_test.write_text("""
#include "OtherTest-Swift-Cxx-Umbrella.hpp"
#include <cassert>
void testOtherConverters() {
  using namespace margelo::nitro;
  using Record = std::unordered_map<std::string, double>;
  using RecordConverter = SwiftConverter<Record, OtherTest::Record_swift__String_double>;
  Record record{{"other", 3}};
  assert(RecordConverter::fromSwift(RecordConverter::toSwift(record)) == record);
  using Variant = std::variant<std::string, double>;
  using VariantConverter = SwiftConverter<Variant, OtherTest::Variant_String_Double_cxx>;
  using BufferVariant = std::variant<ArrayBuffer, std::string>;
  using BufferConverter = SwiftConverter<BufferVariant, OtherTest::Variant_ArrayBuffer_String_cxx>;
  BufferVariant buffer(ArrayBuffer::allocate(4));
  assert(BufferConverter::fromSwift(BufferConverter::toSwift(buffer)) == buffer);
  Variant variant(321.0);
  assert(VariantConverter::fromSwift(VariantConverter::toSwift(variant)) == variant);
}
""")
    other_test_object = work / "other-test.o"
    subprocess.run(other_cpp + ["-c", str(other_test), "-o", str(other_test_object)], check=True)
    other_objects.append(other_test_object)
    main = work / "main.o"
    subprocess.run(cpp + ["-c", str(fixture / "main.cpp"), "-o", str(main)], check=True)
    callback_objects = []
    for source in ["callbacks", "variants"]:
        if not (fixture / f"{source}.cpp").exists():
            continue
        obj = work / f"{source}.o"
        subprocess.run(cpp + ["-I", str(hermes / "hermes/API"), "-I", str(hermes / "hermes/public"),
                              "-c", str(fixture / f"{source}.cpp"), "-o", str(obj)], check=True)
        callback_objects.append(obj)
    # NitroModulesSwiftBridge already includes HermesJSI; link the runtime for JS callback tests.
    hermes_objects = [hermes_products / f"{target}.o" for target in
                      ["Hermes", "HermesDTOA", "HermesIntl", "HermesLLVH", "HermesRuntimeTypeInfo", "HermesVM", "HermesZip"]]
    executable = work / "SwiftConverterTests"
    subprocess.run(swift + [str(obj) for obj in objects + other_objects + [main] + callback_objects + hermes_objects] +
                   [str(products / "libNitroModulesSwiftBridge.a"), "-framework", "Foundation", "-framework", "CoreFoundation",
                    "-o", str(executable)], check=True)
    subprocess.run([str(executable)], check=True)
    print("SwiftConverter fixtures compiled and all native and JS assertions passed.")
