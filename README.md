# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `ea6360fe5ec3a8fa1d308e2fa9a4314c6d2ccd46`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51029611393), run:

```sh
git worktree add --detach ../test-head ea6360fe5ec3a8fa1d308e2fa9a4314c6d2ccd46
python3 experiment.py experiment.json ../test-head ea6360fe5ec3a8fa1d308e2fa9a4314c6d2ccd46 fac54747772c771702fbbcfd5c2ec713476e4de1ae2da765e4dd911669b77a10 head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad fac54747772c771702fbbcfd5c2ec713476e4de1ae2da765e4dd911669b77a10 base.json
```
