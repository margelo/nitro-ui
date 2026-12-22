# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `3c30d73895088ee88c88132b405e842445c841de`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51035065054), run:

```sh
git worktree add --detach ../test-head 3c30d73895088ee88c88132b405e842445c841de
python3 experiment.py experiment.json ../test-head 3c30d73895088ee88c88132b405e842445c841de b04e1cd9444d3fda1abe3a7b3ff48bb885f24234e634f7e24cbc34a4fa4d7e61 head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad b04e1cd9444d3fda1abe3a7b3ff48bb885f24234e634f7e24cbc34a4fa4d7e61 base.json
```
