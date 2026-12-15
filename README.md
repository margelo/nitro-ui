# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `de7e590879f4f3c8a56a755731c3856ccff3f85c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49497909067), run:

```sh
git worktree add --detach ../test-head de7e590879f4f3c8a56a755731c3856ccff3f85c
python3 experiment.py experiment.json ../test-head de7e590879f4f3c8a56a755731c3856ccff3f85c 41e9526e0391e4dfe65f09f8e33db3c479f4d78319c45062922e37796de617b5 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 41e9526e0391e4dfe65f09f8e33db3c479f4d78319c45062922e37796de617b5 base.json
```
