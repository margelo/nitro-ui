"""Select example app CI jobs from the paths changed by a push or pull request."""

import os
import subprocess
from pathlib import PurePosixPath


EXAMPLE = PurePosixPath("apps/React Nitro Example")
IOS_APP = EXAMPLE / "React Nitro Example"
IOS_PROJECT = EXAMPLE / "React Nitro Example.xcodeproj"

HARNESS_INDEPENDENT_DIRS = (
    PurePosixPath("docs"),
    PurePosixPath(".agents"),
    PurePosixPath("packages/create-react-nitro"),
    PurePosixPath("packages/bundler/test"),
    PurePosixPath("packages/bundler/tests"),
    PurePosixPath("packages/react-nitro-ffigen/test"),
    PurePosixPath("packages/react-nitro-renderer/test"),
    PurePosixPath("scripts/release-notes"),
)
RELEASE_SCRIPTS = {"scripts/release.ts", "scripts/releaseGitHub.ts", "scripts/releaseRegistry.ts"}


def jobs_for(path):
    parts = path.parts
    if "android" in parts or ".android.harness." in path.name:
        jobs = {"android"}
    elif ("ios" in parts or "/nitrogen/generated/apple/" in path.as_posix()
          or path.suffix == ".swift" or ".ios.harness." in path.name
          or path.is_relative_to(IOS_APP) or path.is_relative_to(IOS_PROJECT)):
        return {"ios"}
    else:
        jobs = {"ios", "android"}

    # The harness bundles its own entry. The example screens, starter template,
    # documentation and release tooling aren't loaded by the current suites.
    for directory in HARNESS_INDEPENDENT_DIRS:
        if path.is_relative_to(directory):
            return jobs
    if path.suffix == ".md" or str(path) in RELEASE_SCRIPTS:
        return jobs
    if path.is_relative_to(EXAMPLE / "src") and ".harness." not in path.name:
        return jobs

    jobs.add("harness")
    return jobs


def selected_jobs():
    base = os.environ["BASE_SHA"]
    head = os.environ["HEAD_SHA"]
    event = os.environ["GITHUB_EVENT_NAME"]
    rewritten = os.environ["FORCE_PUSH"] == "true"
    if event == "workflow_dispatch" or rewritten or base == "0" * 40:
        return {"android", "ios", "harness"}

    revisions = [base, head]
    if event == "pull_request":
        revisions = [f"{base}...{head}"]

    # Treat moves as deletion + addition so both platforms see a cross-platform move.
    changes = subprocess.check_output(["git", "diff", "--no-renames", "--name-only", "-z", *revisions, "--"])
    jobs = set()
    for name in changes.split(b"\0"):
        if name:
            filename = os.fsdecode(name)
            path = PurePosixPath(filename)
            affected = jobs_for(path)
            jobs.update(affected)
    return jobs


if __name__ == "__main__":
    jobs = selected_jobs()
    for job in ("android", "ios", "harness"):
        enabled = "true" if job in jobs else "false"
        print(f"{job}={enabled}")
