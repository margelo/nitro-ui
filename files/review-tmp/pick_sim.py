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
print(runtime['identifier'], phones[-1]['identifier'], runtime['version'])
