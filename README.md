# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `ea6360fe5ec3a8fa1d308e2fa9a4314c6d2ccd46`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51043571544), run:

```sh
git worktree add --detach ../test-head ea6360fe5ec3a8fa1d308e2fa9a4314c6d2ccd46
python3 experiment.py experiment.json ../test-head ea6360fe5ec3a8fa1d308e2fa9a4314c6d2ccd46 984d00b5c5602c63065b5339e00eb8f434553632d10fba600dd649a2d57163b9 head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad 984d00b5c5602c63065b5339e00eb8f434553632d10fba600dd649a2d57163b9 base.json
```
