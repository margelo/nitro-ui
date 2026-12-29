"""Android benchmark staging must leave incompatible checkouts untouched."""

from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from suite_sources import ANDROID_SOURCES


HERE = Path(__file__).resolve().parent
RUNTIME = Path("packages/nitro-ui-runtime/android/src/main/cpp/AndroidRuntime.cpp")


class BenchmarkStagingTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.runtime = self.root / RUNTIME
        self.runtime.parent.mkdir(parents=True)
        self.command = [sys.executable, HERE / "prepare.py", self.root, "candidate"]

    def test_incompatible_runtime_does_not_stage_a_probe(self):
        builder = "auto config = ::hermes::vm::RuntimeConfig::Builder()"
        for contents in (builder + ".withGCConfig(custom);", builder + "\n" + builder):
            with self.subTest(contents=contents):
                self.runtime.write_text(contents)
                result = subprocess.run(self.command, capture_output=True, text=True)
                self.assertIn("Check the benchmark GC callback", result.stderr)
                after = self.runtime.read_text()
                self.assertEqual(after, contents)
                probe = self.runtime.with_name("BenchmarkGC.hpp")
                installed = probe.exists()
                self.assertFalse(installed)

    def test_repeated_staging_keeps_one_callback_and_matching_round_counts(self):
        repository = HERE.parents[1]
        app = self.root / "apps/example"
        shutil.copyfile(repository / RUNTIME, self.runtime)
        for name in ("package.json", "android/app/build.gradle.kts", "app.json"):
            destination = app / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(repository / "apps/example" / name, destination)
        subprocess.run(self.command, check=True)
        provenance = app / "src/performance/provenance.ts"
        original = provenance.read_text()
        subprocess.run(self.command, check=True)
        staged = provenance.read_text()
        self.assertEqual(original, staged)
        runtime = self.runtime.read_text()
        callbacks = runtime.count(".withCallback(measureYoungPause)")
        self.assertEqual(callbacks, 1)
        driver = (app / ANDROID_SOURCES / "BenchmarkInteraction.kt").read_text()
        lines = staged.splitlines()
        rounds = lines[0].removeprefix("export const screenPressureRounds = ")
        self.assertIn(f"private const val SCREEN_PRESSURE_ROUNDS = {rounds}\n", driver)
