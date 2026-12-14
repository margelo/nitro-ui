# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `a01fcfef6f9429e8edffbe411d6c0cc4e7a9a288`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49312419353), run:

```sh
git worktree add --detach ../test-head a01fcfef6f9429e8edffbe411d6c0cc4e7a9a288
python3 experiment.py experiment.json ../test-head a01fcfef6f9429e8edffbe411d6c0cc4e7a9a288 a7365649e3a88ad4f3f89bb7999606ac422e680bfab8af2d7022547028a77ad1 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c a7365649e3a88ad4f3f89bb7999606ac422e680bfab8af2d7022547028a77ad1 base.json
```
