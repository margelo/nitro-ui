# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `08bd68dfbe22e18f895f4282a9ac5fd3ae8e7b34`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49353968634), run:

```sh
git worktree add --detach ../test-head 08bd68dfbe22e18f895f4282a9ac5fd3ae8e7b34
python3 experiment.py experiment.json ../test-head 08bd68dfbe22e18f895f4282a9ac5fd3ae8e7b34 23a4d05fbf5f54f36aed6009fc2c8b097a2b8481c9bea8650a96aea4f869dbc5 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 23a4d05fbf5f54f36aed6009fc2c8b097a2b8481c9bea8650a96aea4f869dbc5 base.json
```
