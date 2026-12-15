# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `09233aaec7aa230ef4edf6e018b271d4f2765459`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49461319414), run:

```sh
git worktree add --detach ../test-head 09233aaec7aa230ef4edf6e018b271d4f2765459
python3 experiment.py experiment.json ../test-head 09233aaec7aa230ef4edf6e018b271d4f2765459 506195ee2bff6441dc45e55db20fb9eb0f3523d5c5cfa4214f5368531dd609c9 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 506195ee2bff6441dc45e55db20fb9eb0f3523d5c5cfa4214f5368531dd609c9 base.json
```
