import glob, sys, xml.etree.ElementTree as ET
paths = sys.argv[1:]
if not paths:
    print('NO TEST XML FOUND')
    sys.exit(0)
for path in paths:
    root = ET.parse(path).getroot()
    print(f"{root.get('name')}: tests={root.get('tests')} failures={root.get('failures')} errors={root.get('errors')} skipped={root.get('skipped')}")
    for case in root.iter('testcase'):
        bad = case.find('failure')
        if bad is None:
            bad = case.find('error')
        if bad is None:
            print(f"  PASS {case.get('name')}")
        else:
            msg = (bad.get('message') or bad.text or '').strip().splitlines()
            print(f"  FAIL {case.get('name')}: {msg[0][:300] if msg else ''}")
