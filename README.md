# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `818c33451c2d3f42f3d99397d04e856bafc9340b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51029807698), run:

```sh
git worktree add --detach ../test-head 818c33451c2d3f42f3d99397d04e856bafc9340b
python3 experiment.py experiment.json ../test-head 818c33451c2d3f42f3d99397d04e856bafc9340b 47a9e0b4b1a528e1e2374530b4996e0c5d67651c5ea9b7c953347549d35e1f05 head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad 47a9e0b4b1a528e1e2374530b4996e0c5d67651c5ea9b7c953347549d35e1f05 base.json
```
