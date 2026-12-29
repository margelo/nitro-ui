"""Fingerprint the workload sources used for a suite launch."""
from hashlib import sha256
from pathlib import Path

ANDROID_SOURCES = Path("android/app/src/release/java/com/margelo/nitroui/example")


def suite_digest(workload):
    directory = workload.parent
    app = directory.parents[1]
    files = sorted((directory / "scenarios").glob("*.ts*"))
    files.extend(sorted(path for path in (directory / "assets").iterdir() if path.is_file()))
    files.extend([
        workload, directory / "entry.tsx",
        app / ANDROID_SOURCES / "BenchmarkInteraction.kt",
        app / ANDROID_SOURCES / "BenchmarkPaintActivity.kt",
        app / ANDROID_SOURCES / "BenchmarkSnapshot.kt",
    ])
    probe = app.parents[1] / "packages/nitro-ui-runtime/android/src/main/cpp/BenchmarkGC.hpp"
    if not probe.is_file():
        raise ValueError("Missing BenchmarkGC.hpp. Stage both benchmark builds with prepare.py before running the suite.")
    files.append(probe)
    digest = sha256()
    for source in files:
        key = probe.name if source == probe else source.relative_to(app).as_posix()
        digest.update(key.encode())
        digest.update(b"\0")
        contents = source.read_bytes()
        digest.update(len(contents).to_bytes(8, "big"))
        digest.update(contents)
    return digest.hexdigest()
