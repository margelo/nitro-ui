# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `f2bfc1c16945d34801164cbc3395c40b924f184e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50598486839), run:

```sh
git worktree add --detach ../test-head f2bfc1c16945d34801164cbc3395c40b924f184e
python3 experiment.py experiment.json ../test-head f2bfc1c16945d34801164cbc3395c40b924f184e 41f3345788c1c113f495e8068e8773dbb3adbb532482dc4dc456093fe1b9d200 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 41f3345788c1c113f495e8068e8773dbb3adbb532482dc4dc456093fe1b9d200 base.json
```
