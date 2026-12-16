# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `07e956897aed32406f1efa2e4ca7a5df86115d6c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49717577887), run:

```sh
git worktree add --detach ../test-head 07e956897aed32406f1efa2e4ca7a5df86115d6c
python3 experiment.py experiment.json ../test-head 07e956897aed32406f1efa2e4ca7a5df86115d6c 4c4ae7f8851c46b2e9d90d6bc884fe7e2ec6238b2d6d37eeff74e29cf75f26ef head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 4c4ae7f8851c46b2e9d90d6bc884fe7e2ec6238b2d6d37eeff74e29cf75f26ef base.json
```
