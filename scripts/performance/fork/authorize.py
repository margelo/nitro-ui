"""Resolve a maintainer's /check to immutable base and fork commits."""

import json
import os
from pathlib import Path
import re
import subprocess


def api(path, *options):
    response = subprocess.check_output(["gh", "api", *options, path], text=True)
    return json.loads(response)


def authorize(event, repository, lookup=api):
    comment = event["comment"]
    command = re.fullmatch(r"/check(?: ([0-9a-fA-F]{40}))?", comment["body"].strip())
    if command is None:
        raise ValueError("Use /check after approving the current revision, or /check followed by its full commit SHA.")
    number = event["issue"]["number"]
    user = comment["user"]["login"]
    permission = lookup(f"repos/{repository}/collaborators/{user}/permission")
    if permission["user"]["permissions"].get("push") is not True:
        raise ValueError("Only maintainers with write access can request a device.")
    path = f"repos/{repository}/pulls/{number}"
    pull = lookup(path)
    if pull["state"] != "open" or pull["base"]["repo"]["full_name"] != repository:
        raise ValueError("Expected an open pull request against this repository.")
    if pull["head"]["repo"] is None or pull["head"]["repo"]["id"] == pull["base"]["repo"]["id"]:
        raise ValueError("Use /check on a fork pull request.")
    base = pull["base"]["sha"]
    head = pull["head"]["sha"]
    if not all(re.fullmatch(r"[0-9a-f]{40}", sha) for sha in (base, head)):
        raise ValueError("GitHub did not return immutable commit IDs.")
    requested = command.group(1)
    if requested is not None:
        if requested.lower() != head:
            raise ValueError("The requested SHA is no longer the current head of this PR.")
    else:
        pages = lookup(f"{path}/reviews?per_page=100", "--paginate", "--slurp")
        decisions = [review for page in pages for review in page
                     if review["user"]["id"] == comment["user"]["id"]
                     and review["state"] in ("APPROVED", "CHANGES_REQUESTED", "DISMISSED")]
        latest = max(decisions, key=lambda review: review["id"], default=None)
        if latest is None or latest["state"] != "APPROVED" or latest["commit_id"] != head:
            raise ValueError("Approve the current commit first or specify the reviewed commit with /check <full SHA>.")
    return base, head


if __name__ == "__main__":
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())
    try:
        base, head = authorize(event, os.environ["GITHUB_REPOSITORY"])
    except ValueError as error:
        raise SystemExit(str(error))
    with open(os.environ["GITHUB_OUTPUT"], "a") as output:
        output.write(f"base={base}\nhead={head}\n")
