# Repository preferences

- Include a real caller with a new API when practical. A narrow throwing stub is fine when another part is not implemented yet; keep prerequisite PRs buildable.
- Apply review feedback to equivalent code throughout the affected PR stack.
- Keep new tests, fixtures, and benchmarks outside the repo unless requested otherwise. Do not remove existing tests.
- Use the user's Git identity; no AI author or co-author.
- Use Humanizer for public prose when available. Keep PR descriptions short and concrete. Never use em dashes.

Use the relevant skill:

- [Nitrogen](.agents/skills/react-nitro-nitrogen/SKILL.md) for generator changes.
- [Swift/C++](.agents/skills/react-nitro-swift-cxx/SKILL.md) for converters and bridge changes.
