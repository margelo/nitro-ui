# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `fb88eae9865c4a2ac45b62cfbef54b99d38a2482`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50600342992), run:

```sh
git worktree add --detach ../test-head fb88eae9865c4a2ac45b62cfbef54b99d38a2482
python3 experiment.py experiment.json ../test-head fb88eae9865c4a2ac45b62cfbef54b99d38a2482 7b089fa93e69c150669b5dbb3c9cc0ebeda0d2d5005f3e8f534d1682faa2e2ce head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 7b089fa93e69c150669b5dbb3c9cc0ebeda0d2d5005f3e8f534d1682faa2e2ce base.json
```
