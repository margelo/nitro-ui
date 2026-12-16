import pathlib, shutil, sys

# Builds a base copy of the networking sources: the head file with this PR's Headers.ts diff reversed.
head_root = pathlib.Path(sys.argv[1])
base_root = pathlib.Path(sys.argv[2])
src = head_root / 'packages/nitro-networking/src'
dst = base_root / 'packages/nitro-networking/src'
if base_root.exists():
    shutil.rmtree(base_root)
shutil.copytree(src, dst)
p = dst / 'Headers.ts'
s = p.read_text()

start = s.index('function isHeaderWhitespace(code: number)')
end = s.index("  if (/[\\x00\\r\\n\\u0100-\\u{10ffff}]/u.test(normalized))")
base_norm = (
    "function normalizeValue(value: string): string {\n"
    "  const bytes = String(value)\n"
    "  const normalized = bytes.replace(/^[\\t\\n\\r ]+|[\\t\\n\\r ]+$/g, '')\n"
)
s = s[:start] + base_norm + s[end:]

combine = (
    "function combine(values: string[]): string {\n"
    "  const first = values[0]\n"
    "  return values.length === 1 && first !== undefined ? first : values.join(', ')\n"
    "}\n\n"
)
assert s.count(combine) == 1, 'combine block not found'
s = s.replace(combine, '')

get_new = "    if (values === undefined) return null\n    return combine(values)\n"
assert s.count(get_new) == 1, 'get body not found'
s = s.replace(get_new, "    return values?.join(', ') ?? null\n")

req_new = 'result[name] = combine(values)'
assert s.count(req_new) == 1, 'toRequestFields line not found'
s = s.replace(req_new, "result[name] = values.join(', ')")

assert 'isHeaderWhitespace' not in s and 'combine(' not in s
p.write_text(s)
print('wrote base', p)
