# Reproduce the review experiment

The reviewer ran the same files and commands against base `5a89e0c5edfcdd315e1b724eecc5433580607089` and head `2e49c93460afb283abb88d4cec1a3ed5dad63f25`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49359816122), run:

```sh
git worktree add --detach ../test-head 2e49c93460afb283abb88d4cec1a3ed5dad63f25
python3 experiment.py experiment.json ../test-head 2e49c93460afb283abb88d4cec1a3ed5dad63f25 dc00e955f7e743c86573b1bb7141d77d84c94926b47c251699f14fafa230d4e0 head.json
git worktree add --detach ../test-base 5a89e0c5edfcdd315e1b724eecc5433580607089
python3 experiment.py experiment.json ../test-base 5a89e0c5edfcdd315e1b724eecc5433580607089 dc00e955f7e743c86573b1bb7141d77d84c94926b47c251699f14fafa230d4e0 base.json
```
