# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `d8b48e5fed39f4e44a7785ee5be17c4a37a9c974`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50597687936), run:

```sh
git worktree add --detach ../test-head d8b48e5fed39f4e44a7785ee5be17c4a37a9c974
python3 experiment.py experiment.json ../test-head d8b48e5fed39f4e44a7785ee5be17c4a37a9c974 596009c4d18c17723a1cff21f9cb0eb6363c123e0df9605b762c041caeb759cb head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 596009c4d18c17723a1cff21f9cb0eb6363c123e0df9605b762c041caeb759cb base.json
```
