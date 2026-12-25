# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `1386ad1a11747a6bc3adb430c7fe66d5485bda56`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51726404522), run:

```sh
git worktree add --detach ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56
python3 experiment.py experiment.json ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56 656b941b4c7f3f26bc5502399715f00d07494e4107f8d81f8e68e2d4aca13616 head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 656b941b4c7f3f26bc5502399715f00d07494e4107f8d81f8e68e2d4aca13616 base.json
```
