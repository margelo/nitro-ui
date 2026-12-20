# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `fb88eae9865c4a2ac45b62cfbef54b99d38a2482`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50596749546), run:

```sh
git worktree add --detach ../test-head fb88eae9865c4a2ac45b62cfbef54b99d38a2482
python3 experiment.py experiment.json ../test-head fb88eae9865c4a2ac45b62cfbef54b99d38a2482 e376445fc667907fce3e8a90ce175d828ebf184c14e22fa81a94596022d31b69 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 e376445fc667907fce3e8a90ce175d828ebf184c14e22fa81a94596022d31b69 base.json
```
