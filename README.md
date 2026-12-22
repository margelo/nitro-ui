# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `a779b5b0881c169f885756f4ff0921b47e0c513c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51035180672), run:

```sh
git worktree add --detach ../test-head a779b5b0881c169f885756f4ff0921b47e0c513c
python3 experiment.py experiment.json ../test-head a779b5b0881c169f885756f4ff0921b47e0c513c ae2ede70de0d18a545cb9ab9d7761612e31ac65602515be513d553dff7850b7d head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad ae2ede70de0d18a545cb9ab9d7761612e31ac65602515be513d553dff7850b7d base.json
```
