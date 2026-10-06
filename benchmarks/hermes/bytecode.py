#!/usr/bin/env python3
"""Measure source versus optimized release bytecode using the same native-builtin VM."""
import json
import statistics
from run import ROOT, WORK, HERE, run

source = WORK / 'react.js'
bytecode = WORK / 'react.hbc'
# Both bundles select production React, so dev/prod differences are excluded.
run(['bun', '-e', "import {bundle} from './packages/bundler/src/bundle'; await bundle('benchmarks/hermes/react.js', '.build/hermes-benchmarks/react.js', 'release')"], cwd=ROOT)
run(['bun', ROOT / 'packages/bundler/src/build.ts', HERE / 'react.js', bytecode, '--release'])
results = {'metadata': {'samples': 15, 'discarded_processes': 3, 'iterations': 100000,
                       'runtime': 'native builtins, same build as builtins-m5-max.json',
                       'source_and_bytecode': 'both production React 19.3 / reconciler 0.34',
                       'file_io': 'excluded'}, 'sizes': {'source': source.stat().st_size, 'bytecode': bytecode.stat().st_size}, 'cases': {'source': [], 'bytecode': []}}
for index in range(18):
    variants = [('source', source), ('bytecode', bytecode)]
    if index % 2: variants.reverse()
    for name, path in variants:
        result = json.loads(run([WORK / 'native/runner', path, 'react-elements', 100000]))
        assert result['checksum'] == 4999950000, result
        if index >= 3: results['cases'][name].append(result)
output = HERE / 'results/bytecode-m5-max.json'
output.write_text(json.dumps(results, indent=2) + '\n')
for phase in ['prepare_ms', 'evaluate_ms', 'work_ms', 'peak_rss_bytes']:
    print(phase, {k: statistics.median(s[phase] for s in v) for k, v in results['cases'].items()})
print(results['sizes'])
