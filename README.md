# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `b672f0f42174e6bac814fbbfd3b8fdd0ac835b18`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52689424120), run:

```sh
git worktree add --detach ../test-head b672f0f42174e6bac814fbbfd3b8fdd0ac835b18
python3 experiment.py experiment.json ../test-head b672f0f42174e6bac814fbbfd3b8fdd0ac835b18 41b00f26eebdccdb1d141f6591ac903031933eddede72b1164b5be52b0516c0b head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 41b00f26eebdccdb1d141f6591ac903031933eddede72b1164b5be52b0516c0b base.json
```
