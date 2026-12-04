"""Fingerprint the workload sources used for a suite launch."""
from hashlib import sha256
from pathlib import Path

INTERACTION_RECEIVER = Path("android/app/src/release/java/com/margelo/nitroui/example/BenchmarkInteraction.kt")


def suite_digest(workload):
    directory = workload.parent
    app = directory.parents[1]
    files = sorted((directory / "scenarios").glob("*.ts*"))
    files.extend([workload, directory / "entry.tsx", app / INTERACTION_RECEIVER])
    digest = sha256()
    for source in files:
        digest.update(source.relative_to(app).as_posix().encode())
        digest.update(b"\0")
        contents = source.read_bytes()
        digest.update(len(contents).to_bytes(8, "big"))
        digest.update(contents)
    return digest.hexdigest()
