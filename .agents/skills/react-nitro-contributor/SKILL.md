---
name: react-nitro-contributor
description: Implement, review, verify, and prepare PRs in react-nitro. Use for package placement, reviewable API changes, PR stacks, and choosing local checks; pair with the relevant codegen, interop, or core skill for implementation details.
---

## Choose the scope

Read [package structure](references/package-structure.md) when choosing where a change belongs or changing dependencies. Read [verification](references/verification.md) when selecting checks or measuring performance. Paths in these references are relative to the repository root.

For a new independent PR, fetch the current base branch before branching. For an existing PR or stack, inspect the current remote heads and bases before editing; another task or the maintainer may have updated or merged them. Reuse a suitable clean worktree and keep unrelated working changes intact.

## Make each PR understandable on its own

- Include the production caller that explains why a new constructor, converter, or abstraction exists whenever practical. A reviewer should be able to follow the value from caller through conversion to consumer in the same diff.
- Split by usable behavior when possible. Avoid a stack of unused infrastructure followed by one large integration PR.
- If a dependency prevents a complete implementation, a narrow, explicit throwing or aborting stub can make the caller reviewable. Describe the missing behavior, ensure unsupported calls cannot silently succeed, and keep each PR buildable. A debug-only assertion is insufficient if release could continue with invalid behavior.
- If a caller cannot sensibly land in the same PR, explain the dependency and point to the intended use. Do not invent a caller or add unnecessary scaffolding just to satisfy this preference.
- Prefer the existing representation and direct control flow. Add a helper class, variant alternative, or public state only when a concrete caller needs the distinction. Private converter access can be appropriate without expanding the public model.
- Keep related includes together unless an actual dependency or established grouping explains the separation. Preserve required include order.

Apply review feedback to equivalent code throughout the affected change or stack. For example, a comment explaining an automatic Array conversion also belongs on the equivalent Optional, Promise, and Callback convenience specializations. Describe the condition precisely: a default Swift representation need not be the same C++ type.

## Verify and publish

Choose checks that exercise the changed behavior using the verification reference. Keep temporary validation code out of commits, as required by the root `AGENTS.md`. A formatting-only edit needs diff inspection; a generated native signature needs an actual native compile.

When updating an authorized PR stack, preserve unrelated edits, inspect each diff against its intended base, and propagate changes through the affected descendants. Capture remote SHAs before rewriting and use explicit force-with-lease protection. Check that remote branch heads and PR bases match the intended result. A stale lease requires inspecting the new changes before retrying.

Creating or editing skills does not itself authorize future pushes, merges, or messages. Publish only within the user's requested task. Use the configured Git author identity and inspect the staged diff before committing.

Write PR titles and descriptions for someone who has not read the chat:

- Start with the concrete problem and resulting behavior. Include a caller or before/after example when it clarifies the change.
- State the relevant verification and any remaining limitation. Distinguish typechecking, native compilation, runtime checks, and benchmarks.
- Keep simple changes to a few sentences. Omit the conversation history, abandoned designs, generic praise, and claims unsupported by a check.
- Update the title and description if the final scope changes. Use plain language, no em dashes, and the Humanizer skill when available.

Report the PR link and the important validation result. If publishing fails, distinguish the local commit from what reached GitHub.
