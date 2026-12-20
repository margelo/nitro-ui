# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `026ddc9fd6a14d4e8a043f6abb9c7ced1b5f767f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50597230146), run:

```sh
git worktree add --detach ../test-head 026ddc9fd6a14d4e8a043f6abb9c7ced1b5f767f
python3 experiment.py experiment.json ../test-head 026ddc9fd6a14d4e8a043f6abb9c7ced1b5f767f df4e519aec7dc29911685d875054aa21c962da4caeb25068b14bfbd2dde1d5c6 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 df4e519aec7dc29911685d875054aa21c962da4caeb25068b14bfbd2dde1d5c6 base.json
```
