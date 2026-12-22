# Reproduce the review experiment

The reviewer ran the same files and commands against base `fe675dd86ce99036f375a98924fe738050bc17d1` and head `254db98c5d121b239e7bb2dd46e0547cecb7d4f4`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51040682518), run:

```sh
git worktree add --detach ../test-head 254db98c5d121b239e7bb2dd46e0547cecb7d4f4
python3 experiment.py experiment.json ../test-head 254db98c5d121b239e7bb2dd46e0547cecb7d4f4 8d8f7a1a6474c9b00446605248e61881a08f2c0deab52aedf683cc38b3ddb00c head.json
git worktree add --detach ../test-base fe675dd86ce99036f375a98924fe738050bc17d1
python3 experiment.py experiment.json ../test-base fe675dd86ce99036f375a98924fe738050bc17d1 8d8f7a1a6474c9b00446605248e61881a08f2c0deab52aedf683cc38b3ddb00c base.json
```
