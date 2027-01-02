# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `978d8b0e1dd0f4243e189a63ed85fd3d03373037`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/53276990146), run:

```sh
git worktree add --detach ../test-head 978d8b0e1dd0f4243e189a63ed85fd3d03373037
python3 experiment.py experiment.json ../test-head 978d8b0e1dd0f4243e189a63ed85fd3d03373037 6187ffcf4ed53898dd8fd193a9dd21a5caf9c3f9e4459ec93da338a7fc3f48a3 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 6187ffcf4ed53898dd8fd193a9dd21a5caf9c3f9e4459ec93da338a7fc3f48a3 base.json
```
