# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `1386ad1a11747a6bc3adb430c7fe66d5485bda56`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51731685618), run:

```sh
git worktree add --detach ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56
python3 experiment.py experiment.json ../test-head 1386ad1a11747a6bc3adb430c7fe66d5485bda56 62cfdb91bfc9012a38fe245ae1a633b801e5cc5af4a2235ad090a72c0d191d53 head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 62cfdb91bfc9012a38fe245ae1a633b801e5cc5af4a2235ad090a72c0d191d53 base.json
```
