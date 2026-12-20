# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `73409068f4692b7f81206693b00b62b5087754f1`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50599469188), run:

```sh
git worktree add --detach ../test-head 73409068f4692b7f81206693b00b62b5087754f1
python3 experiment.py experiment.json ../test-head 73409068f4692b7f81206693b00b62b5087754f1 a4d69a2bd6f9b98bc770a0c91891bdcda791c5f71d226a53f0873ae41af268a2 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 a4d69a2bd6f9b98bc770a0c91891bdcda791c5f71d226a53f0873ae41af268a2 base.json
```
