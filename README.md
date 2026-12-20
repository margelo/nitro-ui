# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `1b120f2a6d172870d4a7b5d3a2f2f14dba618084`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50603258980), run:

```sh
git worktree add --detach ../test-head 1b120f2a6d172870d4a7b5d3a2f2f14dba618084
python3 experiment.py experiment.json ../test-head 1b120f2a6d172870d4a7b5d3a2f2f14dba618084 2529cbf544116e504a77b0b2a608f2f53985baecbc4130970e2e9916a05b00dc head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 2529cbf544116e504a77b0b2a608f2f53985baecbc4130970e2e9916a05b00dc base.json
```
