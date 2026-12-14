# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `22284e1ac41416c3c562a648a911bc6ca395c20a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49357309360), run:

```sh
git worktree add --detach ../test-head 22284e1ac41416c3c562a648a911bc6ca395c20a
python3 experiment.py experiment.json ../test-head 22284e1ac41416c3c562a648a911bc6ca395c20a a576297938c4a6d875577c41eb25a60d0fc03be5ed6bdb75f9afd7a20a1d4967 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c a576297938c4a6d875577c41eb25a60d0fc03be5ed6bdb75f9afd7a20a1d4967 base.json
```
