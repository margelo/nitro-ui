# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `f979784d950270d4e92caa6815c968cdc8dd6996`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50597428093), run:

```sh
git worktree add --detach ../test-head f979784d950270d4e92caa6815c968cdc8dd6996
python3 experiment.py experiment.json ../test-head f979784d950270d4e92caa6815c968cdc8dd6996 08b66b7cb2b6554686fb4ad2d0369bdedb4c7e65074842d6a083e3d77e895c39 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 08b66b7cb2b6554686fb4ad2d0369bdedb4c7e65074842d6a083e3d77e895c39 base.json
```
