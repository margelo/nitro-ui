# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `109b499b1db7182f5aed9911ca3c14103338f530`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52688344239), run:

```sh
git worktree add --detach ../test-head 109b499b1db7182f5aed9911ca3c14103338f530
python3 experiment.py experiment.json ../test-head 109b499b1db7182f5aed9911ca3c14103338f530 c3cbbe0ef9a80183c3b07817c37bb90407b105269d84fc21091cff4a715ceead head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e c3cbbe0ef9a80183c3b07817c37bb90407b105269d84fc21091cff4a715ceead base.json
```
