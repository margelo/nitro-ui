# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `1386ad1a11747a6bc3adb430c7fe66d5485bda56`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51727467470), run:

```sh
git worktree add --detach ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56
python3 experiment.py experiment.json ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56 244bfd61279291c4c22d982a2ba1079ea0a0b8d8c6cae0b355bc406918a93bac head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 244bfd61279291c4c22d982a2ba1079ea0a0b8d8c6cae0b355bc406918a93bac base.json
```
