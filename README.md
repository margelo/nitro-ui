# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `194df852517b26348b1b2c5d6491884a24e1bc4c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49715737105), run:

```sh
git worktree add --detach ../test-head 194df852517b26348b1b2c5d6491884a24e1bc4c
python3 experiment.py experiment.json ../test-head 194df852517b26348b1b2c5d6491884a24e1bc4c 06c11458e0c58908558c7185db1bf03aa56675d154bc307bea45f49f569680ea head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 06c11458e0c58908558c7185db1bf03aa56675d154bc307bea45f49f569680ea base.json
```
