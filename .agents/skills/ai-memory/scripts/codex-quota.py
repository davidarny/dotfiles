"""Print the Codex subscription quota behind the ai-memory Hindsight LLM.

Run on the server through SSH: ssh ai-memory python3 - < scripts/codex-quota.py
Read-only: it queries usage with the access token in /root/.codex/auth.json and
never refreshes or rewrites the token file.
"""

import json
import urllib.request
from datetime import datetime, timezone

tokens = json.load(open("/root/.codex/auth.json"))["tokens"]
request = urllib.request.Request(
    "https://chatgpt.com/backend-api/wham/usage",
    headers={
        "Authorization": "Bearer " + tokens["access_token"],
        "ChatGPT-Account-Id": tokens.get("account_id", ""),
        "User-Agent": "codex_cli_rs/0.160.0",
        "originator": "codex_cli_rs",
    },
)
usage = json.load(urllib.request.urlopen(request, timeout=20))


def describe(name, limit):
    window = limit["primary_window"]
    reset = datetime.fromtimestamp(window["reset_at"], timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    state = "available" if limit["allowed"] else "exhausted"
    print(f"{name}: {window['used_percent']}% used, {state}, resets {reset}")


print("plan:", usage.get("plan_type"))
describe("main (gpt-6-luna)", usage["rate_limit"])
for extra in usage.get("additional_rate_limits") or []:
    describe(f"{extra['limit_name']} (serves {extra.get('normal_model_slug')})", extra["rate_limit"])
