"""Regression decisions for the Android screen replacement workload."""

import json
from pathlib import Path
import tempfile
import unittest

import report


class ScreenPressureTest(unittest.TestCase):
    def compare(self, *, omit=(), **candidate):
        with tempfile.TemporaryDirectory() as output:
            folder = Path(output)
            session = {"lease": "device", "pairs": 64, "completedPairs": 64, "first": "baseline",
                       "adaptive": False, "finished": True}
            metadata = json.dumps(session)
            (folder / "session.json").write_text(metadata)
            metrics = dict.fromkeys(report.PRIMARY, 100)
            metrics.update(scrollTotalFrames=10, scrollJankyFrames=1, scrollJankPct=10, scrollDroppedReports=0,
                           screenPressureYoungCollections=10, screenPressureYoungPauseMs=4)
            for name in omit:
                del metrics[name]
            with (folder / "raw.jsonl").open("w") as stream:
                arms = ["baseline", "candidate"]
                for pair in range(1, 65):
                    for position, variant in enumerate(arms, 1):
                        values = metrics | candidate if variant == "candidate" else metrics
                        row = {"session": "device", "pair": pair, "position": position,
                               "variant": variant, "metrics": values}
                        line = json.dumps(row)
                        stream.write(line + "\n")
                    arms.reverse()
            return report.analyze(folder)

    def test_cpu_and_memory_are_checked_independently(self):
        for name in report.PRESSURE:
            with self.subTest(metric=name):
                result = self.compare(**{name: 106})
                self.assertEqual(result["verdict"], "regression")
                self.assertEqual(result["metrics"][name]["classification"], "regression")

    def test_more_collections_alone_do_not_fail_the_comparison(self):
        result = self.compare(screenPressureYoungCollections=100, screenPressurePeakRssBytes=80)
        self.assertEqual(result["verdict"], "within regression limits")
        counts = result["diagnostics"]["screenPressureYoungCollections"]
        self.assertEqual(counts["candidate"]["median"], 100)

    def test_older_sessions_have_incomplete_coverage(self):
        omitted = (*report.PRESSURE, "screenPressureYoungCollections", "screenPressureYoungPauseMs")
        result = self.compare(omit=omitted)
        self.assertEqual(result["verdict"], "incomplete coverage")
        self.assertEqual(result["metrics"]["screenPressurePeakRssBytes"]["classification"], "inconclusive")

    def test_missing_probe_is_not_a_zero_cost_result(self):
        with self.assertRaisesRegex(ValueError, "screenPressureYoungPauseMs"):
            self.compare(screenPressureYoungPauseMs=0)
