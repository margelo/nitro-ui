# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `a779b5b0881c169f885756f4ff0921b47e0c513c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51031029495), run:

```sh
git worktree add --detach ../test-head a779b5b0881c169f885756f4ff0921b47e0c513c
python3 experiment.py experiment.json ../test-head a779b5b0881c169f885756f4ff0921b47e0c513c 50ad2c478e5ef9f918c947a88df762a6a999c08a498b6aaa1f05b06bdfda4ecc head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad 50ad2c478e5ef9f918c947a88df762a6a999c08a498b6aaa1f05b06bdfda4ecc base.json
```
