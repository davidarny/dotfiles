"""Choose one reviewer per available provider using CodexBar's active limits."""

import argparse
import json
import math
import re
import subprocess


# The provider here is the CodexBar usage source, independent of the agent host.
# Each pair is (preferred, fallback); None means the provider has no fallback.
TARGETS = {"codex": ("astra", "sol"), "claude": ("opus", None)}


def read_usage(provider, account=None):
    """Keep account information and raw CLI output out of the review brief."""
    command = ["codexbar", "usage", "--provider", provider, "--json", "--no-credits"]
    if provider == "claude" and account:
        command.extend(["--account", account])
    try:
        result = subprocess.run(command, capture_output=True, check=True, timeout=20)
        records = json.loads(result.stdout)
    except (OSError, ValueError, subprocess.SubprocessError):
        return {}
    if not isinstance(records, list) or len(records) != 1:
        return {}
    record = records[0]
    if not isinstance(record, dict) or record.get("provider") != provider:
        return {}
    usage = record.get("usage")
    return usage if record.get("error") is None and isinstance(usage, dict) else {}


def windows(usage, model):
    """Yield shared session/week limits and limits explicitly scoped to this model."""
    yield usage.get("primary")
    yield usage.get("secondary")

    extras = usage.get("extraRateWindows")
    if not isinstance(extras, list):
        return
    scoped = re.compile(rf"(?<![a-z0-9]){model}(?![a-z0-9])", re.IGNORECASE)
    for extra in extras:
        if isinstance(extra, dict) and scoped.search(f"{extra.get('id')} {extra.get('title')}"):
            yield extra.get("window")


def remaining_percent(usage, model):
    """Use the smallest remaining share without rounding at the threshold."""
    remaining = []
    for window in windows(usage, model):
        used = window.get("usedPercent") if isinstance(window, dict) else None
        if type(used) in (int, float) and math.isfinite(used) and used >= 0:
            remaining.append(max(0, 100 - used))
    return min(remaining, default=None)


def choose(available, usage):
    """Select independently, even when only one provider can run a reviewer."""
    primary = []
    limits = {}
    for provider, (preferred, fallback) in TARGETS.items():
        if preferred in available:
            limit = remaining_percent(usage.get(provider, {}), preferred)
            limits[preferred] = limit
            if limit is None or limit >= 10 or fallback not in available:
                primary.append(preferred)
                continue
        if fallback in available:
            primary.append(fallback)

    return {"primary": primary, "effort": "xhigh", "remainingPercent": limits}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    models = [model for pair in TARGETS.values() for model in pair if model]
    parser.add_argument("available", nargs="*", help=f"Available xhigh families: {', '.join(models)}")
    parser.add_argument("--claude-account", help="Claude token account label in CodexBar")
    args = parser.parse_args()
    for model in args.available:
        if model not in models:
            parser.error(f"unknown model family: {model}")
    usage = {}
    if "astra" in args.available:
        usage["codex"] = read_usage("codex")
    if "opus" in args.available:
        usage["claude"] = read_usage("claude", args.claude_account)
    print(json.dumps(choose(args.available, usage)))


if __name__ == "__main__":
    main()
