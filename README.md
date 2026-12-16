# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `03e84c776ab20f0381a873997699224564f14244`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49716178660), run:

```sh
git worktree add --detach ../test-head 03e84c776ab20f0381a873997699224564f14244
python3 experiment.py experiment.json ../test-head 03e84c776ab20f0381a873997699224564f14244 645be25df2ff69ea91af4367b4c165574f867d533fc5455730663c60e191e4d8 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 645be25df2ff69ea91af4367b4c165574f867d533fc5455730663c60e191e4d8 base.json
```
