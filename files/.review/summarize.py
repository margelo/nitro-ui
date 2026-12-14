import glob, os, sys
import xml.etree.ElementTree as ET
roots = sys.argv[1:]
files = []
for r in roots:
    files += glob.glob(os.path.join(r, '**', 'TEST-*.xml'), recursive=True)
if not files:
    print('NO TEST XML FOUND')
    sys.exit(0)
total = fail = 0
for f in sorted(files):
    s = ET.parse(f).getroot()
    t = int(s.get('tests', 0)); fl = int(s.get('failures', 0)) + int(s.get('errors', 0)); sk = int(s.get('skipped', 0))
    total += t; fail += fl
    print(f"{s.get('name')}: tests={t} failed={fl} skipped={sk}")
    for c in s.findall('testcase'):
        for k in ('failure', 'error'):
            e = c.find(k)
            if e is not None:
                msg = (e.get('message') or (e.text or '')).strip().splitlines()
                print(f"  FAIL {c.get('name')}: {msg[0][:300] if msg else ''}")
    so = s.find('system-out')
    if so is not None and so.text:
        for line in so.text.splitlines():
            if 'REVIEW' in line:
                print('  ' + line[:300])
print(f'TOTAL tests={total} failed={fail}')
