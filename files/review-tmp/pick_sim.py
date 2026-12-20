import json
import sys

data = json.load(sys.stdin)
runtimes = [r for r in data.get('runtimes', []) if r.get('platform') == 'iOS' and r.get('isAvailable')]
PREF = 'com.apple.CoreSimulator.SimDeviceType.iPhone-17'
def ver(r):
    return [int(x) for x in r['version'].split('.') if x.isdigit()]
def has_pref(r):
    return any(t.get('identifier') == PREF for t in r.get('supportedDeviceTypes', []))
cands = [r for r in runtimes if has_pref(r)]
if cands:
    cands.sort(key=ver)
    print(cands[-1]['identifier'], PREF, cands[-1]['version'])
    sys.exit(0)
runtimes.sort(key=ver)
if not runtimes:
    sys.exit('no iOS runtime')
r = runtimes[-1]
phones = [t['identifier'] for t in r.get('supportedDeviceTypes', []) if t.get('productFamily') == 'iPhone']
print(r['identifier'], next((i for i in phones if 'iPhone-17' in i), phones[-1]), r['version'])
