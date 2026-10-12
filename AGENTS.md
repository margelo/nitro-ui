# Repository instructions

- Include a real caller alongside a new API or abstraction in the same PR when practical. See the contribution skill for splitting work that cannot be completed together.
- Keep new tests, fixtures, and benchmark harnesses outside the repository unless the user explicitly changes this policy. Run useful verification and report the results. Preserve existing tests.
- Use the user's configured Git identity. Do not add an AI author or co-author.
- Use plain, concise prose and normal hyphens instead of em dashes. Use the Humanizer skill for public PR text and comments when available; the contribution skill includes the local writing guidance.

Read the skills relevant to the task:

| Work | Skill |
| --- | --- |
| Implementing or reviewing a change, choosing packages, verification, or preparing a PR | [react-nitro-contributor](.agents/skills/react-nitro-contributor/SKILL.md) |
| Nitrogen templates, generated bindings, or generated imports | [react-nitro-nitrogen](.agents/skills/react-nitro-nitrogen/SKILL.md) |
| Swift/C++ converters, Swift-generated headers, or bridge targets | [react-nitro-swift-cxx](.agents/skills/react-nitro-swift-cxx/SKILL.md) |
| HybridObjects, JSI, callbacks, promises, dispatchers, or native ownership | [react-nitro-core](.agents/skills/react-nitro-core/SKILL.md) |

Current user instructions take precedence. Read only the relevant skills and references. Follow the checked-out source and manifests when paths or APIs change; a discussion or proposed API is not an implemented contract.
