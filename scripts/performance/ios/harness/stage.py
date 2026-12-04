"""Stage the shared renderer suite in an expendable example app checkout."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("checkout", type=Path)
args = parser.parse_args()
app = args.checkout / "apps/example"
destination = app / "src/performance"
destination.mkdir()
workload = args.checkout / "scripts/performance/scenarios/render.tsx"
staged = destination / "render.tsx"
shutil.copyfile(workload, staged)
entry = Path(__file__).with_name("entry.tsx")
shutil.copyfile(entry, destination / entry.name)
# The example Xcode target explicitly passes --entry src/index.tsx.
(app / "src/index.tsx").write_text("import './performance/entry'\n")
manifest = app / "package.json"
package = json.loads(manifest.read_text())
package["dependencies"]["@callstack/nitro-performance-analytics"] = "0.2.1"
contents = json.dumps(package, indent=2)
manifest.write_text(contents + "\n")
digest = hashlib.sha256(staged.read_bytes()).hexdigest()
print(f"Staged mount/update workload SHA-256 {digest}")
