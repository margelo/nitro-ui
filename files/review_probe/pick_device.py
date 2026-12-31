import json, subprocess, sys

def sim(*args):
    return json.loads(subprocess.check_output(['xcrun', 'simctl', 'list', *args, '-j']))

runtimes = [r for r in sim('runtimes')['runtimes'] if r.get('platform') == 'iOS' and r.get('isAvailable')]
runtimes.sort(key=lambda r: [int(p) for p in r.get('version', '0').split('.') if p.isdigit()])
if not runtimes:
    print('NONE')
    sys.exit(0)
runtime = runtimes[-1]
supported = [d for d in runtime.get('supportedDeviceTypes', []) if d.get('productFamily') == 'iPhone' or d.get('name', '').startswith('iPhone')]
preferred = [d for d in supported if d.get('name') == 'iPhone 17']
choice = (preferred or supported or [None])[-1]
if choice is None:
    print('NONE')
else:
    print(runtime['identifier'] + ' ' + choice['identifier'])
