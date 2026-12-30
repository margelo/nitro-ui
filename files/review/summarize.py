import glob, sys, xml.etree.ElementTree as ET
files = glob.glob('**/build/test-results/testDebugUnitTest/*.xml', recursive=True)
print('result files:', len(files))
tot = fail = skip = 0
for f in sorted(files):
    r = ET.parse(f).getroot()
    t, fl, er, sk = int(r.get('tests')), int(r.get('failures')), int(r.get('errors')), int(r.get('skipped'))
    tot += t; fail += fl + er; skip += sk
    name = r.get('name')
    if fl or er or 'NativeContainer' in name or 'ReviewProbe' in name or 'ViewStateLayoutPass' in name:
        print(f'{name}: tests={t} failures={fl} errors={er} skipped={sk}')
    for tc in r.findall('testcase'):
        for bad in list(tc.findall('failure')) + list(tc.findall('error')):
            print('  FAIL', tc.get('name'), (bad.get('message') or '')[:300])
    so = r.find('system-out')
    if so is not None and so.text:
        for line in so.text.splitlines():
            if line.startswith('PROBE'):
                print(line)
print(f'TOTAL tests={tot} failed={fail} skipped={skip}')
