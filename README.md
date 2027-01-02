# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `978d8b0e1dd0f4243e189a63ed85fd3d03373037`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/53276550725), run:

```sh
git worktree add --detach ../test-head 978d8b0e1dd0f4243e189a63ed85fd3d03373037
python3 experiment.py experiment.json ../test-head 978d8b0e1dd0f4243e189a63ed85fd3d03373037 be2b70db361a1835e6b73354bb4d4c1111179bfdfaf3c5fe026cb4938836e61b head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e be2b70db361a1835e6b73354bb4d4c1111179bfdfaf3c5fe026cb4938836e61b base.json
```
