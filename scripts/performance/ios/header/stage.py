"""Stage the iOS large-title benchmark into an expendable example checkout."""
import argparse
import hashlib
from pathlib import Path
import shutil
import urllib.request

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("checkout", type=Path)
args = parser.parse_args()
source = Path(__file__).parent
app = args.checkout / "apps/example"
shutil.copyfile(source / "entry.tsx", app / "src/index.tsx")
shutil.copyfile(source / "SceneDelegate.swift", app / "NitroUI Example/SceneDelegate.swift")
# Same released implementation and digest as the iOS layout performance fixture.
revision = "d0f91e83bbe1be64efa3fd60a2a2253b553b5ff1"
path = "packages/react-native-sdk/apple/Sources/CallstackPerformanceAnalytics/ThreadBenchmark.swift"
with urllib.request.urlopen(f"https://raw.githubusercontent.com/callstackincubator/performance-analytics/{revision}/{path}") as response:
    timing = response.read()
if hashlib.sha256(timing).hexdigest() != "f7c70f02647cc94580be84cc8ae256d21657f635c53453fc5f3e0bd9d0e28ee8":
    raise ValueError("Unexpected timing implementation")
(app / "NitroUI Example/ThreadBenchmark.swift").write_bytes(timing)
print("Staged header-collapse fixture with 64 rows and 384 measured frames")
