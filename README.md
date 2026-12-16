# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `fe490beba213eb68ee6927651b9ff769061bc36c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49717232245), run:

```sh
git worktree add --detach ../test-head fe490beba213eb68ee6927651b9ff769061bc36c
python3 experiment.py experiment.json ../test-head fe490beba213eb68ee6927651b9ff769061bc36c b83b4f3f2a75e89543bf6b3b96561cbe4ef68af9671b3eab8c0dbe9c9ac00264 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c b83b4f3f2a75e89543bf6b3b96561cbe4ef68af9671b3eab8c0dbe9c9ac00264 base.json
```
