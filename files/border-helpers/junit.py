import re, sys
from xml.sax.saxutils import escape, quoteattr

log = open(sys.argv[1], errors='replace').read().splitlines()
out = sys.argv[2]
cases = {}
fails = {}
for line in log:
    m = re.search(r"Test Case '-\[(\S+) (\w+)\]' (passed|failed) \(([0-9.]+) seconds\)", line)
    if m:
        cases[(m.group(1), m.group(2))] = (m.group(3), m.group(4))
        continue
    m = re.search(r"error: -\[(\S+) (\w+)\] : (.*)", line)
    if m:
        fails.setdefault((m.group(1), m.group(2)), []).append(m.group(3))
nfail = sum(1 for v in cases.values() if v[0] == 'failed')
with open(out, 'w') as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n')
    f.write('<testsuites><testsuite name="BorderAnimationTests" tests="%d" failures="%d">\n' % (len(cases), nfail))
    for (cls, name), (status, secs) in cases.items():
        f.write('<testcase classname=%s name=%s time="%s">' % (quoteattr(cls), quoteattr(name), secs))
        if status == 'failed':
            msg = '\n'.join(fails.get((cls, name), ['failed']))
            f.write('<failure message=%s>%s</failure>' % (quoteattr(msg[:500]), escape(msg)))
        f.write('</testcase>\n')
    f.write('</testsuite></testsuites>\n')
print('junit: %d cases, %d failed -> %s' % (len(cases), nfail, out))
