# Reproduce the review experiment

The reviewer ran the same files and commands against base `ce547c90ce2904e8bf8221b8509543e1fe25cfd9` and head `ae74c47a9be4d2966c43327245f826f44a910b10`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49605799495), run:

```sh
git worktree add --detach ../test-head ae74c47a9be4d2966c43327245f826f44a910b10
python3 experiment.py experiment.json ../test-head ae74c47a9be4d2966c43327245f826f44a910b10 5dd38e925e99830ffe334ef86be721775e26b38262c510598c9125a2088db938 head.json
git worktree add --detach ../test-base ce547c90ce2904e8bf8221b8509543e1fe25cfd9
python3 experiment.py experiment.json ../test-base ce547c90ce2904e8bf8221b8509543e1fe25cfd9 5dd38e925e99830ffe334ef86be721775e26b38262c510598c9125a2088db938 base.json
```
