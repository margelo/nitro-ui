# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `396e11392b6b13e66d541c980aa8d0723ebeef0b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50595349434), run:

```sh
git worktree add --detach ../test-head 396e11392b6b13e66d541c980aa8d0723ebeef0b
python3 experiment.py experiment.json ../test-head 396e11392b6b13e66d541c980aa8d0723ebeef0b b5d533fdc56b4d5699acd470ba82f570dbe1925f8c5fa6a7f587912f5cd1ac1d head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 b5d533fdc56b4d5699acd470ba82f570dbe1925f8c5fa6a7f587912f5cd1ac1d base.json
```
