# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `fe490beba213eb68ee6927651b9ff769061bc36c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49718067889), run:

```sh
git worktree add --detach ../test-head fe490beba213eb68ee6927651b9ff769061bc36c
python3 experiment.py experiment.json ../test-head fe490beba213eb68ee6927651b9ff769061bc36c 1f65f04b8914a6a530e691b110795a47e0ec1c5f006843e341e1cf2ff2f55a7c head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 1f65f04b8914a6a530e691b110795a47e0ec1c5f006843e341e1cf2ff2f55a7c base.json
```
