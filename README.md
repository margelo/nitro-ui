# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `8ae62abf0be0e4f20d57a91c42705e57c50b3495`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50786097964), run:

```sh
git worktree add --detach ../test-head 8ae62abf0be0e4f20d57a91c42705e57c50b3495
python3 experiment.py experiment.json ../test-head 8ae62abf0be0e4f20d57a91c42705e57c50b3495 243fb5b14102e762c0d3788a289843ae6f6756f7dcba4b345dd24568ebb20583 head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad 243fb5b14102e762c0d3788a289843ae6f6756f7dcba4b345dd24568ebb20583 base.json
```
