# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `fe490beba213eb68ee6927651b9ff769061bc36c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49716597812), run:

```sh
git worktree add --detach ../test-head fe490beba213eb68ee6927651b9ff769061bc36c
python3 experiment.py experiment.json ../test-head fe490beba213eb68ee6927651b9ff769061bc36c 86be0f53d351ae12e27577e0b94c629b83579b349764b4dc5e5fd4bcf96c31c8 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 86be0f53d351ae12e27577e0b94c629b83579b349764b4dc5e5fd4bcf96c31c8 base.json
```
