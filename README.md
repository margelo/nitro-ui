# Reproduce the review experiment

The reviewer ran the same files and commands against base `820114aaceddfc5f48ab3270e2ceb1ba471cafbc` and head `b15f18d0344a03f225e51ffe10bfb87e7afe5d0d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49459690941), run:

```sh
git worktree add --detach ../test-head b15f18d0344a03f225e51ffe10bfb87e7afe5d0d
python3 experiment.py experiment.json ../test-head b15f18d0344a03f225e51ffe10bfb87e7afe5d0d edd5ffc5524b30425eb3c483a5b0b2c5578117a89e68f9e71853ab2c07cba12d head.json
git worktree add --detach ../test-base 820114aaceddfc5f48ab3270e2ceb1ba471cafbc
python3 experiment.py experiment.json ../test-base 820114aaceddfc5f48ab3270e2ceb1ba471cafbc edd5ffc5524b30425eb3c483a5b0b2c5578117a89e68f9e71853ab2c07cba12d base.json
```
