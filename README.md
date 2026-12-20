# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `396e11392b6b13e66d541c980aa8d0723ebeef0b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50596018044), run:

```sh
git worktree add --detach ../test-head 396e11392b6b13e66d541c980aa8d0723ebeef0b
python3 experiment.py experiment.json ../test-head 396e11392b6b13e66d541c980aa8d0723ebeef0b 67c82ecca0fe9757e44ac99f6468f354bc80d1643135468b4ebaa6ea79ff844f head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 67c82ecca0fe9757e44ac99f6468f354bc80d1643135468b4ebaa6ea79ff844f base.json
```
