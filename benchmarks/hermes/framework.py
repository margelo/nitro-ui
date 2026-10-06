#!/usr/bin/env python3
"""Compare actual React Nitro rendering with bytecode/native framework code."""
import argparse
import json
import os
from pathlib import Path
import statistics
import subprocess
from run import ROOT, WORK, HERE, SOURCE, HOST, run

FRAMEWORK = ROOT / 'packages/react-nitro-runtime/StaticFramework'
YOGA = ROOT / 'packages/react-nitro-yoga'
NATIVE = WORK / 'native'

def build():
    commands = [
        ['bun', ROOT / 'packages/bundler/src/framework.ts'],
        ['cmake', '-S', YOGA / 'yoga/yoga', '-B', WORK / 'yoga', '-DCMAKE_BUILD_TYPE=Release'],
        ['cmake', '--build', WORK / 'yoga', '--parallel', '8'],
    ]
    with (WORK / 'framework-build.log').open('w') as log:
        for command in commands:
            subprocess.run([str(a) for a in command], check=True, stdout=log, stderr=log)
        for name, source in [('framework', ROOT / '.build/static-framework/framework.js'), ('framework-host', HERE / 'framework-host.js'), ('framework-app', HERE / 'framework-app.js')]:
            subprocess.run([str(HOST / 'bin/hermesc'), '-O', '-g0', '-emit-binary', '-out', str(WORK / f'{name}.hbc'), str(source)], check=True, stdout=log, stderr=log)
        for name, source in [('framework', FRAMEWORK / 'framework.c'), ('yoga', YOGA / 'Generated/yoga.c')]:
            command = ['clang', '-O3', '-DNDEBUG', '-DSTATIC_HERMES', '-std=gnu11', '-fno-strict-aliasing', '-fno-strict-overflow', '-c', source,
                       '-I', SOURCE / 'include', '-I', NATIVE / 'lib/config', '-I', YOGA / 'yoga', '-I', YOGA / 'Generated', '-o', WORK / f'{name}.o']
            subprocess.run([str(a) for a in command], check=True, stdout=log, stderr=log)
        for variant in ['bytecode', 'native']:
            command = ['clang++', '-O3', '-DNDEBUG', '-DBENCH_FRAMEWORK', '-std=c++17', HERE / 'Runner.cpp',
                       WORK / 'yoga.o', WORK / 'yoga/libyogacore.a',
                       '-I', SOURCE / 'API', '-I', SOURCE / 'API/jsi', '-I', SOURCE / 'public', '-I', SOURCE / 'include', '-I', NATIVE / 'lib/config',
                       '-L', NATIVE / 'lib', '-lhermesvm', f'-Wl,-rpath,{NATIVE / "lib"}', '-o', WORK / f'framework-{variant}']
            if variant == 'native': command += ['-DNATIVE_FRAMEWORK', WORK / 'framework.o']
            subprocess.run([str(a) for a in command], check=True, stdout=log, stderr=log)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--skip-build', action='store_true')
    parser.add_argument('--build-only', action='store_true')
    parser.add_argument('--samples', type=int, default=15)
    parser.add_argument('--iterations', type=int, default=500)
    args = parser.parse_args()
    if not args.skip_build: build()
    if args.build_only: return
    env = dict(os.environ, NITRO_BENCH_HOST=str(WORK / 'framework-host.hbc'), NITRO_BENCH_FRAMEWORK=str(WORK / 'framework.hbc'))
    results = {'metadata': {'samples': args.samples, 'warmups': 3, 'updates': args.iterations, 'labels_per_update': 50,
        'runtime': 'same pinned native-builtin Hermes as builtins-m5-max.json; JIT off',
        'framework_id': json.loads((FRAMEWORK / 'framework.json').read_text())['id'],
        'host': 'real Yoga, JS stand-ins for UIKit HybridObjects; excludes native label measurement and Swift/JSI setters',
        'application': 'identical bytecode in both variants, including the useState component',
        'timing': 'framework_ms measures initialization with inputs already read; excludes process startup and file reads; workload excludes all loads'},
        'sizes': {name: (WORK / name).stat().st_size for name in ['framework-bytecode', 'framework-native', 'framework.hbc', 'framework.o']}, 'cases': {'bytecode': [], 'native': []}}
    for i in range(args.samples + 3):
        variants = ['bytecode', 'native'] if i % 2 == 0 else ['native', 'bytecode']
        for variant in variants:
            result = json.loads(run([WORK / f'framework-{variant}', WORK / 'framework-app.hbc', 'render', args.iterations], env=env))
            assert result['checksum'] == args.iterations * 50, result
            if i >= 3: results['cases'][variant].append(result)
    output = HERE / 'results/framework-m5-max.json'
    output.write_text(json.dumps(results, indent=2) + '\n')
    for phase in ['framework_ms', 'work_ms', 'peak_rss_bytes']:
        print(phase, {k: statistics.median(s[phase] for s in v) for k, v in results['cases'].items()})
    print(results['sizes'])

if __name__ == '__main__': main()
