# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `d82823b8edef1641b2119071dc3762e7f77b1ed9`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50596362594), run:

```sh
git worktree add --detach ../test-head d82823b8edef1641b2119071dc3762e7f77b1ed9
python3 experiment.py experiment.json ../test-head d82823b8edef1641b2119071dc3762e7f77b1ed9 1a66379e9f3d383a6dd46361cefec74ef2967fbd37de15c04fda9e7f742f09f9 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 1a66379e9f3d383a6dd46361cefec74ef2967fbd37de15c04fda9e7f742f09f9 base.json
```
