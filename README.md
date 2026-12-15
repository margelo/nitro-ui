# Reproduce the review experiment

The reviewer ran the same files and commands against base `9107c2c750bd872391f9e963f0d18409ec44a193` and head `2932a7aa0b4034675957967c1242b300c7aa80a3`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49604628162), run:

```sh
git worktree add --detach ../test-head 2932a7aa0b4034675957967c1242b300c7aa80a3
python3 experiment.py experiment.json ../test-head 2932a7aa0b4034675957967c1242b300c7aa80a3 44484fdf6c055ebd870625801a444482ea8a13fea7948741bd1638131d6cc301 head.json
git worktree add --detach ../test-base 9107c2c750bd872391f9e963f0d18409ec44a193
python3 experiment.py experiment.json ../test-base 9107c2c750bd872391f9e963f0d18409ec44a193 44484fdf6c055ebd870625801a444482ea8a13fea7948741bd1638131d6cc301 base.json
```
