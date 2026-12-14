# Reproduce the review experiment

The reviewer ran the same files and commands against base `8f8895ce33145fdc5337c4c3c757e2c3381b0d3e` and head `612220b6a77c9d3c8b3037f922063cffc6837c5b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49347653550), run:

```sh
git worktree add --detach ../test-head 612220b6a77c9d3c8b3037f922063cffc6837c5b
python3 experiment.py experiment.json ../test-head 612220b6a77c9d3c8b3037f922063cffc6837c5b 6e435a0d300c7d69b46b9f1328d94fef94506c9226e90eb3d138d50011ea00a2 head.json
git worktree add --detach ../test-base 8f8895ce33145fdc5337c4c3c757e2c3381b0d3e
python3 experiment.py experiment.json ../test-base 8f8895ce33145fdc5337c4c3c757e2c3381b0d3e 6e435a0d300c7d69b46b9f1328d94fef94506c9226e90eb3d138d50011ea00a2 base.json
```
