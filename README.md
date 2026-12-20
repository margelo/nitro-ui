# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `38da65438e322adc85a05206a1de6b79da9e768c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50596530668), run:

```sh
git worktree add --detach ../test-head 38da65438e322adc85a05206a1de6b79da9e768c
python3 experiment.py experiment.json ../test-head 38da65438e322adc85a05206a1de6b79da9e768c ff8c7f6efd4aff94adf9aaf358dcc8166813edfe60fe53de40391b762a1883d5 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 ff8c7f6efd4aff94adf9aaf358dcc8166813edfe60fe53de40391b762a1883d5 base.json
```
