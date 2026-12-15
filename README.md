# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `9c92ffd8823e4e57087495c235f79670877dd402`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49456104010), run:

```sh
git worktree add --detach ../test-head 9c92ffd8823e4e57087495c235f79670877dd402
python3 experiment.py experiment.json ../test-head 9c92ffd8823e4e57087495c235f79670877dd402 c25e4d7576dc470afcdb1a0af7ea8e24b9c8b58fd1d410a2f8d5f0d350a02797 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c c25e4d7576dc470afcdb1a0af7ea8e24b9c8b58fd1d410a2f8d5f0d350a02797 base.json
```
