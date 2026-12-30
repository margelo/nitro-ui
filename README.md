# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `972cc4e970f8e47309c520333f0ad405e497f902`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52687803489), run:

```sh
git worktree add --detach ../test-head 972cc4e970f8e47309c520333f0ad405e497f902
python3 experiment.py experiment.json ../test-head 972cc4e970f8e47309c520333f0ad405e497f902 7b90522f15395d98eb0e0d1db3f57b458f6fa982c97bfe96bacd449ad0e71131 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 7b90522f15395d98eb0e0d1db3f57b458f6fa982c97bfe96bacd449ad0e71131 base.json
```
