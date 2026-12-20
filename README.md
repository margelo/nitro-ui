# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `38da65438e322adc85a05206a1de6b79da9e768c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50597078098), run:

```sh
git worktree add --detach ../test-head 38da65438e322adc85a05206a1de6b79da9e768c
python3 experiment.py experiment.json ../test-head 38da65438e322adc85a05206a1de6b79da9e768c c5960bc53ef3432ed42c33bff374f68c6373db85eb0fcc06ac13d1d5a55664d2 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 c5960bc53ef3432ed42c33bff374f68c6373db85eb0fcc06ac13d1d5a55664d2 base.json
```
