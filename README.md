# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `822b433f0c855039aa0f4b628c1c03fb05628b32`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50595082356), run:

```sh
git worktree add --detach ../test-head 822b433f0c855039aa0f4b628c1c03fb05628b32
python3 experiment.py experiment.json ../test-head 822b433f0c855039aa0f4b628c1c03fb05628b32 0759df6474fd90417915e27a38d0227fe2689b19f20218b5b07563a06778148c head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 0759df6474fd90417915e27a38d0227fe2689b19f20218b5b07563a06778148c base.json
```
