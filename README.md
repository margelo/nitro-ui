# Reproduce the review experiment

The reviewer ran the same files and commands against base `ac5fee24fe4c19ebbf25eb5e0b9c18cde153dcc0` and head `b6583849f8290a49d75e12b874a2001cb1c3ebde`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49891739867), run:

```sh
git worktree add --detach ../test-head b6583849f8290a49d75e12b874a2001cb1c3ebde
python3 experiment.py experiment.json ../test-head b6583849f8290a49d75e12b874a2001cb1c3ebde 46484091f452721da308e4baf98c83d124f62a33a24258f43dddc50e911fbcf6 head.json
git worktree add --detach ../test-base ac5fee24fe4c19ebbf25eb5e0b9c18cde153dcc0
python3 experiment.py experiment.json ../test-base ac5fee24fe4c19ebbf25eb5e0b9c18cde153dcc0 46484091f452721da308e4baf98c83d124f62a33a24258f43dddc50e911fbcf6 base.json
```
