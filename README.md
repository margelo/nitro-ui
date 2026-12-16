# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `03e84c776ab20f0381a873997699224564f14244`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49715770312), run:

```sh
git worktree add --detach ../test-head 03e84c776ab20f0381a873997699224564f14244
python3 experiment.py experiment.json ../test-head 03e84c776ab20f0381a873997699224564f14244 be1b016c98f23c5f73e1df1447fe6adace8498d5100b0f2d361bc4dd1d191650 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c be1b016c98f23c5f73e1df1447fe6adace8498d5100b0f2d361bc4dd1d191650 base.json
```
