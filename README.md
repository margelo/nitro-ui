# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `a6740775d2a4bcaa912683a92c49ad725b7418e5`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50596494977), run:

```sh
git worktree add --detach ../test-head a6740775d2a4bcaa912683a92c49ad725b7418e5
python3 experiment.py experiment.json ../test-head a6740775d2a4bcaa912683a92c49ad725b7418e5 626afc0559efc4903e3709cd58f6ad63be85d9ded0ab094940d794588ab38d22 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 626afc0559efc4903e3709cd58f6ad63be85d9ded0ab094940d794588ab38d22 base.json
```
