# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `1386ad1a11747a6bc3adb430c7fe66d5485bda56`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51728265386), run:

```sh
git worktree add --detach ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56
python3 experiment.py experiment.json ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56 4d494a3e6057f1c87ef0b1df9071125ee1e3be8b0377af72b6fa5b15bd2262fc head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 4d494a3e6057f1c87ef0b1df9071125ee1e3be8b0377af72b6fa5b15bd2262fc base.json
```
