# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `fb88eae9865c4a2ac45b62cfbef54b99d38a2482`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50599356837), run:

```sh
git worktree add --detach ../test-head fb88eae9865c4a2ac45b62cfbef54b99d38a2482
python3 experiment.py experiment.json ../test-head fb88eae9865c4a2ac45b62cfbef54b99d38a2482 f85d1f35e0ed688677c061e90f3828d01f2f3fba8d6ed98b737475b128e85fc5 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 f85d1f35e0ed688677c061e90f3828d01f2f3fba8d6ed98b737475b128e85fc5 base.json
```
