#!/usr/bin/env python3
"""Compare native/bytecode internal JS on the pinned Hermes, with JIT disabled."""
import argparse
import json
import platform
from pathlib import Path
import statistics
import subprocess

ROOT = Path(__file__).resolve().parents[2]
PACKAGE = ROOT / 'packages/react-nitro-hermes'
SOURCE = PACKAGE / 'hermes'
HOST = PACKAGE / '.build/hermes-cmake'
WORK = ROOT / '.build/hermes-benchmarks'
HERE = Path(__file__).resolve().parent
FLAGS = ['-DCMAKE_BUILD_TYPE=Release', '-DHERMES_ENABLE_INTL=ON',
         '-DHERMES_ENABLE_DEBUGGER=OFF', '-DHERMES_ALLOW_BOOST_CONTEXT=0',
         '-DHERMES_ENABLE_TEST_SUITE=OFF', '-DHERMESVM_ALLOW_JIT=0',
         '-DHERMESVM_HEAP_HV_MODE=HEAP_HV_64', '-DHERMES_SLOW_DEBUG=OFF']


def run(args, **kwargs):
    return subprocess.check_output([str(arg) for arg in args], text=True, **kwargs)


def build():
    WORK.mkdir(parents=True, exist_ok=True)
    with (WORK / 'build.log').open('w') as log:
        subprocess.run(['cmake', '--build', str(HOST), '--target', 'hermesc', 'shermes', '--parallel', '8'], stdout=log, stderr=log, check=True)
        for variant in ['bytecode', 'native']:
            directory = WORK / variant
            commands = [
                ['cmake', '-S', SOURCE, '-B', directory, '-G', 'Ninja', *FLAGS,
                 f'-DIMPORT_HOST_COMPILERS={HOST / "ImportHostCompilers.cmake"}',
                 f'-DHERMESVM_INTERNAL_JAVASCRIPT_NATIVE={"ON" if variant == "native" else "OFF"}'],
                ['cmake', '--build', directory, '--target', 'hermes', 'shermes_console', '--parallel', '8'],
                ['clang++', '-O3', '-DNDEBUG', '-std=c++17', HERE / 'Runner.cpp',
                 '-I', SOURCE / 'API', '-I', SOURCE / 'API/jsi', '-I', SOURCE / 'public',
                 '-I', SOURCE / 'include', '-I', directory / 'lib/config',
                 '-L', directory / 'lib', '-lhermesvm', f'-Wl,-rpath,{directory / "lib"}',
                 '-o', directory / 'runner'],
            ]
            for command in commands:
                subprocess.run([str(arg) for arg in command], stdout=log, stderr=log, check=True)
        subprocess.run([str(HOST / 'bin/hermesc'), '-O', '-g0', '-emit-binary',
                        '-out', str(WORK / 'builtins.hbc'), str(HERE / 'builtins.js')], stdout=log, stderr=log, check=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--skip-build', action='store_true')
    parser.add_argument('--build-only', action='store_true')
    parser.add_argument('--samples', type=int, default=15)
    parser.add_argument('--iterations', type=int, default=30000)
    parser.add_argument('--output', type=Path, default=WORK / 'builtins-results.json')
    args = parser.parse_args()
    if not args.skip_build:
        build()
    if args.build_only:
        return
    results = {'metadata': {'platform': platform.platform(),
        'cpu': run(['sysctl', '-n', 'machdep.cpu.brand_string']).strip(),
        'hermes': run(['git', '-C', SOURCE, 'rev-parse', 'HEAD']).strip(),
        'flags': FLAGS, 'samples': args.samples, 'warmups': 3,
        'iterations': args.iterations, 'order': 'alternating variants per sample',
        'compiler': run(['clang++', '--version']).splitlines()[0]}, 'sizes': {}, 'cases': {}}
    for variant in ['bytecode', 'native']:
        results['sizes'][variant] = (WORK / variant / 'lib/libhermesvm.dylib').stat().st_size
    for scenario in ['empty', 'promise-chain', 'async-await', 'async-iterator', 'iterator-helpers']:
        cases = {name: [] for name in ['bytecode', 'native']}
        n = args.iterations
        expected = 0 if scenario == 'empty' else (n // 2) * (n // 2 + 1) if scenario == 'iterator-helpers' else n
        for index in range(args.samples + 3):
            variants = ['bytecode', 'native'] if index % 2 == 0 else ['native', 'bytecode']
            for variant in variants:
                sample = json.loads(run([WORK / variant / 'runner', WORK / 'builtins.hbc', scenario, n]))
                if sample['checksum'] != expected:
                    raise RuntimeError(f'{scenario}: incorrect checksum {sample}')
                if index >= 3:
                    cases[variant].append(sample)
        results['cases'][scenario] = cases
        print(scenario, {v: round(statistics.median(s['work_ms'] for s in samples), 3) for v, samples in cases.items()}, flush=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(results, indent=2) + '\n')
    print(args.output)

if __name__ == '__main__':
    main()
