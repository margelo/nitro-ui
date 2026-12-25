# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `1386ad1a11747a6bc3adb430c7fe66d5485bda56`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51727088769), run:

```sh
git worktree add --detach ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56
python3 experiment.py experiment.json ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56 91480344c6c7d00d0d0b9bf006b2c5426fc35d3fd1026df6333c90554d1653a6 head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 91480344c6c7d00d0d0b9bf006b2c5426fc35d3fd1026df6333c90554d1653a6 base.json
```
