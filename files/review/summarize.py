import os, sys, xml.etree.ElementTree as ET
files = []
for d, dirs, fs in os.walk('.'):
    if 'node_modules' in d: continue
    for f in fs:
        if f.startswith('TEST-') and f.endswith('.xml') and 'testDebugUnitTest' in d:
            files.append(os.path.join(d, f))
print('result files:', len(files))
tot = fail = 0
for f in sorted(files):
    r = ET.parse(f).getroot()
    t, fl, er = int(r.get('tests')), int(r.get('failures')), int(r.get('errors'))
    tot += t; fail += fl + er
    print(f"{r.get('name')}: tests={t} failures={fl} errors={er}")
    for tc in r.findall('testcase'):
        for bad in list(tc.findall('failure')) + list(tc.findall('error')):
            print('  FAIL', tc.get('name'), (bad.get('message') or '')[:300])
    so = r.find('system-out')
    if so is not None and so.text:
        for line in so.text.splitlines():
            if line.startswith('PROBE'): print(line)
print(f'TOTAL tests={tot} failed={fail}')
