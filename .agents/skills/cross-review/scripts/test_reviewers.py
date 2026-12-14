import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from reviewers import choose, read_usage


ALL_MODELS = ["astra", "sol", "fable", "opus"]


class ReviewerTests(unittest.TestCase):
    def test_cli_with_no_available_models_returns_an_empty_selection(self):
        script = Path(__file__).with_name("reviewers.py")
        output = subprocess.check_output([sys.executable, "-B", script])
        result = json.loads(output)
        self.assertEqual(result["primary"], [])

    def test_selects_both_families_independently(self):
        for codex, claude, expected in [
            (90, 90, ["astra", "fable"]),
            (90, 91, ["astra", "opus"]),
            (91, 90, ["sol", "fable"]),
            (91, 91, ["sol", "opus"]),
        ]:
            usage = {
                "codex": {"secondary": {"usedPercent": codex}},
                "claude": {"primary": {"usedPercent": claude}},
            }
            result = choose(ALL_MODELS, usage)
            self.assertEqual(result["primary"], expected)
            self.assertEqual(result["effort"], "xhigh")

    def test_only_available_models_run_once(self):
        for available, expected in [
            (["astra", "sol"], ["astra"]),
            (["fable", "opus"], ["fable"]),
            (["sol", "opus"], ["sol", "opus"]),
            (["astra", "astra"], ["astra"]),
            ([], []),
        ]:
            self.assertEqual(choose(available, {})["primary"], expected)

    def test_fractional_boundary_without_session_window(self):
        for used, model in [(90, "astra"), (90.1, "sol"), (100, "sol")]:
            with self.subTest(used=used):
                usage = {"primary": None, "secondary": {"usedPercent": used}}
                result = choose(["astra", "sol"], {"codex": usage})
                self.assertEqual(result["primary"], [model])

    def test_low_quota_without_an_alternative_still_gets_a_review(self):
        usage = {"secondary": {"usedPercent": 96}}
        for provider, model in [("codex", "astra"), ("claude", "fable")]:
            with self.subTest(model=model):
                result = choose([model], {provider: usage})
                self.assertEqual(result["primary"], [model])

    def test_fable_only_tighter_than_shared_limit(self):
        usage = {
            "secondary": {"usedPercent": 57},
            "extraRateWindows": [
                {"id": "claude-weekly-scoped-fable", "window": {"usedPercent": 96}},
            ],
        }
        result = choose(ALL_MODELS, {"claude": usage})
        self.assertEqual(result["primary"], ["astra", "opus"])
        self.assertEqual(result["remainingPercent"]["fable"], 4)

    def test_unrelated_windows_do_not_force_fallback(self):
        usage = {
            "primary": {"usedPercent": 90},
            "tertiary": {"usedPercent": 100},
            "extraRateWindows": [
                {"title": "Opus only", "window": {"usedPercent": 100}},
                {"id": "code-review", "window": {"usedPercent": 99}},
                {"id": "other", "window": {"usedPercent": 99}},
            ],
        }
        result = choose(["fable", "opus"], {"claude": usage})
        self.assertEqual(result["primary"], ["fable"])

    def test_usage_above_quota_has_no_remaining_capacity(self):
        usage = {
            "secondary": {"usedPercent": 57},
            "extraRateWindows": [{"title": "Fable only", "window": {"usedPercent": 101}}],
        }
        result = choose(["fable", "opus"], {"claude": usage})
        self.assertEqual(result["primary"], ["opus"])
        self.assertEqual(result["remainingPercent"], {"fable": 0})

    def test_tightest_applicable_limit_wins(self):
        for shared, astra in [(91, 20), (20, 91)]:
            usage = {
                "primary": {"usedPercent": shared},
                "extraRateWindows": [
                    {"title": "Astra only", "window": {"usedPercent": astra}},
                ],
            }
            result = choose(ALL_MODELS, {"codex": usage})
            self.assertEqual(result["primary"], ["sol", "fable"])

    def test_unknown_quota_keeps_preferred_model(self):
        result = choose(ALL_MODELS, {"codex": {"primary": {"usedPercent": None}}})
        self.assertEqual(result["remainingPercent"], {"astra": None, "fable": None})
        self.assertEqual(result["primary"], ["astra", "fable"])

    @patch("reviewers.subprocess.run")
    def test_cli_target_and_account(self, run):
        usage = {"secondary": {"usedPercent": 91}}
        run.return_value.stdout = json.dumps([{"provider": "claude", "usage": usage}])
        self.assertEqual(read_usage("claude", "work"), usage)
        command = run.call_args.args[0]
        self.assertEqual(command[command.index("--account") + 1], "work")
        self.assertEqual(command[command.index("--provider") + 1], "claude")
        self.assertEqual(read_usage("codex"), {})
        self.assertNotIn("--account", run.call_args.args[0])

    @patch("reviewers.subprocess.run")
    def test_unavailable_or_ambiguous_usage(self, run):
        for payload in [
            "broken", "null", "[]",
            '[{"provider":"claude","error":{},"usage":{"secondary":{"usedPercent":99}}}]',
            '[{"provider":"claude"},{"provider":"claude"}]',
        ]:
            run.return_value.stdout = payload
            self.assertEqual(read_usage("claude"), {})
        for failure in [
            FileNotFoundError(),
            subprocess.TimeoutExpired("codexbar", 1),
            subprocess.CalledProcessError(1, "codexbar"),
        ]:
            run.side_effect = failure
            self.assertEqual(read_usage("claude"), {})


if __name__ == "__main__":
    unittest.main()
