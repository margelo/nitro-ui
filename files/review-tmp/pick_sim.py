import json
import sys

data = json.load(sys.stdin)
runtimes = [r for r in data.get('runtimes', []) if r.get('platform') == 'iOS' and r.get('isAvailable')]
runtimes.sort(key=lambda r: [int(x) for x in r['version'].split('.') if x.isdigit()])
if not runtimes:
    sys.exit('no iOS runtime')
runtime = runtimes[-1]
phones = [t for t in runtime.get('supportedDeviceTypes', []) if t.get('productFamily') == 'iPhone']
if not phones:
    sys.exit('no iPhone device type')
preferred = ['com.apple.CoreSimulator.SimDeviceType.iPhone-17', 'com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro', 'com.apple.CoreSimulator.SimDeviceType.iPhone-16']
ids = [t['identifier'] for t in phones]
choice = next((p for p in preferred if p in ids), None)
if choice is None:
    choice = next((i for i in ids if 'iPhone-17' in i), ids[-1])
print(runtime['identifier'], choice, runtime['version'])
