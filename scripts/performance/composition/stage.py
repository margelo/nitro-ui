"""Stage the composition-only benchmark into an expendable example checkout."""

import argparse
from pathlib import Path
import shutil

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("checkout", type=Path)
args = parser.parse_args()
source = Path(__file__).resolve().parent
app = args.checkout / "apps/example"
shutil.copyfile(source / "entry.tsx", app / "src/index.tsx")
shutil.copyfile(source / "SceneDelegate.swift", app / "NitroUI Example/SceneDelegate.swift")

release = app / "android/app/src/release"
kotlin = release / "java/com/margelo/nitroui/example"
kotlin.mkdir(parents=True, exist_ok=True)
shutil.copyfile(source / "CompositionDriver.kt", kotlin / "CompositionDriver.kt")
(release / "AndroidManifest.xml").write_text("""<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <application>
    <receiver android:name=".CompositionDriver" android:exported="true" android:permission="android.permission.DUMP" />
  </application>
</manifest>
""")
print("Staged the composition-only benchmark")
