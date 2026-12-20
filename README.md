# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `e20667f34e1e9f27fcf446d87c06c249dd38db3e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50659626867), run:

```sh
git worktree add --detach ../test-head e20667f34e1e9f27fcf446d87c06c249dd38db3e
python3 experiment.py experiment.json ../test-head e20667f34e1e9f27fcf446d87c06c249dd38db3e 394f7f8302ad94bbd3a55c7ad369c2378e296c074de1cf8f08cea70f38443db1 head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad 394f7f8302ad94bbd3a55c7ad369c2378e296c074de1cf8f08cea70f38443db1 base.json
```
