# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `a39a4e93bf4d882a0d40032ca632122bc1721210`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49655435451), run:

```sh
git worktree add --detach ../test-head a39a4e93bf4d882a0d40032ca632122bc1721210
python3 experiment.py experiment.json ../test-head a39a4e93bf4d882a0d40032ca632122bc1721210 1398faf19d376c473f1238812f617745b7979d300c822074273809035e08004e head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 1398faf19d376c473f1238812f617745b7979d300c822074273809035e08004e base.json
```
