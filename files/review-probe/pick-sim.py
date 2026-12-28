import json, subprocess, sys
data = json.loads(subprocess.check_output(['xcrun', 'simctl', 'list', 'runtimes', '-j']))
runtimes = [r for r in data['runtimes'] if r.get('isAvailable') and r.get('platform') == 'iOS']
for r in reversed(runtimes):
    types = [t for t in r.get('supportedDeviceTypes', []) if t.get('productFamily') == 'iPhone' or 'iPhone' in t.get('name', '')]
    if types:
        print(r['identifier'], types[-1]['identifier'])
        sys.exit(0)
sys.exit(2)
