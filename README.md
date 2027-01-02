# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `1d93daa3573b4a9ac0f888756034b529a27afac8`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/53305491299), run:

```sh
git worktree add --detach ../test-head 1d93daa3573b4a9ac0f888756034b529a27afac8
python3 experiment.py experiment.json ../test-head 1d93daa3573b4a9ac0f888756034b529a27afac8 94d437e8ec127acdb3bd8864b16cf7aa2bb32ee5648e72b4bd9dd99858eeea6f head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 94d437e8ec127acdb3bd8864b16cf7aa2bb32ee5648e72b4bd9dd99858eeea6f base.json
```
