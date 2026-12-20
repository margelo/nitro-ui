# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `79d5f40d7a04201a0272eebf8be2f017df7b4757`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50598831075), run:

```sh
git worktree add --detach ../test-head 79d5f40d7a04201a0272eebf8be2f017df7b4757
python3 experiment.py experiment.json ../test-head 79d5f40d7a04201a0272eebf8be2f017df7b4757 10b5d93c43707dc43b5e6f4447efdca57614baba63662294876ad9058c1198bd head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 10b5d93c43707dc43b5e6f4447efdca57614baba63662294876ad9058c1198bd base.json
```
