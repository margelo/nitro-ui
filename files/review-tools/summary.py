import os, sys, xml.etree.ElementTree as ET
root = sys.argv[1]
files = []
for d, _, names in os.walk(root):
    if 'testDebugUnitTest' in d and 'test-results' in d:
        files += [os.path.join(d, n) for n in names if n.startswith('TEST-') and n.endswith('.xml')]
total = fail = skip = 0
for f in sorted(files):
    t = ET.parse(f).getroot()
    for tc in t.iter('testcase'):
        total += 1
        bad = tc.find('failure') is not None or tc.find('error') is not None
        sk = tc.find('skipped') is not None
        if bad: fail += 1
        if sk: skip += 1
        if 'StackModalTest' in tc.get('classname', '') or bad:
            status = 'FAIL' if bad else ('SKIP' if sk else 'PASS')
            msg = ''
            if bad:
                el = tc.find('failure') if tc.find('failure') is not None else tc.find('error')
                msg = (el.get('message') or '')[:160].replace('\n', ' ')
            print(f"{status} {tc.get('classname').split('.')[-1]}.{tc.get('name')} {msg}")
    out = t.find('system-out')
    if out is not None and out.text:
        for line in out.text.splitlines():
            if line.startswith('PROBE'): print(line)
print(f'xml_files={len(files)} total={total} failed={fail} skipped={skip}')
