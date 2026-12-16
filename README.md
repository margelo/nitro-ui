# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `37740ab5c6d60e411d6dbebe627fc58b8b44a401`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49715530423), run:

```sh
git worktree add --detach ../test-head 37740ab5c6d60e411d6dbebe627fc58b8b44a401
python3 experiment.py experiment.json ../test-head 37740ab5c6d60e411d6dbebe627fc58b8b44a401 b18d9021701ae17bbee7f0a750f87e86d69dbd642075882ef20d20c899214a8f head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c b18d9021701ae17bbee7f0a750f87e86d69dbd642075882ef20d20c899214a8f base.json
```
