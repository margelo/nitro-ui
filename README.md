# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `978d8b0e1dd0f4243e189a63ed85fd3d03373037`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/53277488000), run:

```sh
git worktree add --detach ../test-head 978d8b0e1dd0f4243e189a63ed85fd3d03373037
python3 experiment.py experiment.json ../test-head 978d8b0e1dd0f4243e189a63ed85fd3d03373037 e936089ff416438e89874c4e7ba17539bba3bd5a2a95ab73dbd44faba25710cc head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e e936089ff416438e89874c4e7ba17539bba3bd5a2a95ab73dbd44faba25710cc base.json
```
