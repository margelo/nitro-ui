# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `9e0df69efee6597272aeca24490c88af6955ba50`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50739660134), run:

```sh
git worktree add --detach ../test-head 9e0df69efee6597272aeca24490c88af6955ba50
python3 experiment.py experiment.json ../test-head 9e0df69efee6597272aeca24490c88af6955ba50 60c3bc2ec8280034b60a9e9d7946337a858b53bfaca7bee14adf4757e77b9f0d head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad 60c3bc2ec8280034b60a9e9d7946337a858b53bfaca7bee14adf4757e77b9f0d base.json
```
