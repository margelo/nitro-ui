import json, os, re, statistics, subprocess, sys, time
W = '/tmp/nitro-header-bench'
HEAD = os.getcwd()
RUN = os.path.join(HEAD, 'scripts/performance/ios/header/run.py')
N = 8

def sh(*a, **k):
    return subprocess.check_output(list(a), text=True, **k).strip()

lst = json.loads(sh('xcrun', 'simctl', 'list', '-j', 'devicetypes', 'runtimes'))
runtimes = [r for r in lst['runtimes'] if r.get('isAvailable') and r['platform'] == 'iOS'] if all('platform' in r for r in lst['runtimes']) else [r for r in lst['runtimes'] if r.get('isAvailable') and 'iOS' in r['name']]
runtime = sorted(runtimes, key=lambda r: [int(x) for x in r['version'].split('.')])[-1]
names = [d['name'] for d in lst['devicetypes']]
devtype = 'iPhone 17 Pro' if 'iPhone 17 Pro' in names else [n for n in names if n.startswith('iPhone') and n.endswith('Pro')][-1]
udid = sh('xcrun', 'simctl', 'create', 'Header benchmark', devtype, runtime['identifier'])
results = {'baseline': [], 'candidate': []}
try:
    sh('xcrun', 'simctl', 'bootstatus', udid, '-b')
    for arm in ('baseline', 'candidate'):
        sh('xcrun', 'simctl', 'install', udid, f'{W}/apps/{arm}.app')
    def one(arm, tag):
        out = f'{W}/results/{arm}-{tag}.json'
        os.makedirs(os.path.dirname(out), exist_ok=True)
        p = subprocess.run([sys.executable, RUN, udid, f'com.margelo.nitroui.performance.header.{arm}', out, '--no-video'], capture_output=True, text=True, timeout=240)
        if not os.path.exists(out):
            print(f'{arm} {tag}: no report rc={p.returncode} {p.stderr[-800:]}')
            return None
        r = json.load(open(out))
        m = re.search(r'render:(\d+)', r.get('finalLabel', ''))
        row = dict(arm=arm, tag=tag, rc=p.returncode, renders=int(m.group(1)) if m else None,
                   cpu_ms=r['metrics']['threadCpuNs'] / 1e6 if 'metrics' in r else None,
                   elapsed_ms=r['metrics']['elapsedNs'] / 1e6 if 'metrics' in r else None,
                   label=r.get('finalLabel'), minTop=r.get('minimumTop'), maxTop=r.get('maximumTop'),
                   contentH=r.get('contentHeight'), verified=r.get('verified'), err=r.get('error'))
        print(json.dumps(row), flush=True)
        return row
    for i in range(2):
        for arm in ('baseline', 'candidate'):
            one(arm, f'warmup{i}')
    order = []
    for b in range(N // 2):
        order += [('baseline', 'candidate'), ('candidate', 'baseline')][b % 2]
    for i, arm in enumerate(order):
        r = one(arm, f's{i}')
        if r and r['cpu_ms'] is not None:
            results[arm].append(r)
finally:
    subprocess.run(['xcrun', 'simctl', 'shutdown', udid])
    subprocess.run(['xcrun', 'simctl', 'delete', udid])

print('\n=== SUMMARY (programmatic mode, 384 measured frames, 8 collapse/expand cycles, warmups discarded) ===')
for arm in ('baseline', 'candidate'):
    rs = results[arm]
    if not rs:
        print(arm, 'no valid samples'); continue
    cpu = [r['cpu_ms'] for r in rs]; el = [r['elapsed_ms'] for r in rs]; rn = [r['renders'] for r in rs]
    print(f"{arm}: n={len(rs)} renders={rn} median_renders={statistics.median([x for x in rn if x is not None]) if any(x is not None for x in rn) else None}")
    print(f"  main-thread CPU ms: median={statistics.median(cpu):.1f} min={min(cpu):.1f} max={max(cpu):.1f} all={[round(x,1) for x in cpu]}")
    print(f"  elapsed ms: median={statistics.median(el):.1f} min={min(el):.1f} max={max(el):.1f}")
    print(f"  native top range {rs[0]['minTop']}..{rs[0]['maxTop']} contentHeight={rs[0]['contentH']} verified={[r['verified'] for r in rs]}")
if results['baseline'] and results['candidate']:
    b = statistics.median(r['cpu_ms'] for r in results['baseline']); c = statistics.median(r['cpu_ms'] for r in results['candidate'])
    print(f'CPU median change candidate vs baseline: {100*(c-b)/b:+.1f}%')
print('\n=== ENVIRONMENT ===')
print(open(f'{W}/revisions.txt').read().strip())
print('simulator device type:', devtype, '| runtime:', runtime['name'], runtime['version'])
for cmd in (['sw_vers'], ['xcodebuild', '-version'], ['sysctl', '-n', 'machdep.cpu.brand_string'], ['sysctl', '-n', 'hw.ncpu'], ['uptime']):
    try: print(sh(*cmd))
    except Exception as e: print(cmd, e)
print('build: Release iphonesimulator, Static Hermes production framework (fixture asserts !__DEV__)')
