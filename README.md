# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `972cc4e970f8e47309c520333f0ad405e497f902`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52689537185), run:

```sh
git worktree add --detach ../test-head 972cc4e970f8e47309c520333f0ad405e497f902
python3 experiment.py experiment.json ../test-head 972cc4e970f8e47309c520333f0ad405e497f902 8443a80c8d7034b59b35dec166addc79ed42919f4bae2c5eb16a666a9c970c81 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 8443a80c8d7034b59b35dec166addc79ed42919f4bae2c5eb16a666a9c970c81 base.json
```
