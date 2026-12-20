# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `1b120f2a6d172870d4a7b5d3a2f2f14dba618084`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50603908199), run:

```sh
git worktree add --detach ../test-head 1b120f2a6d172870d4a7b5d3a2f2f14dba618084
python3 experiment.py experiment.json ../test-head 1b120f2a6d172870d4a7b5d3a2f2f14dba618084 44f83b3ec94e07780e94120eee2e5d6cad9cb90f101ef272698d3cd4d1d85bcf head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 44f83b3ec94e07780e94120eee2e5d6cad9cb90f101ef272698d3cd4d1d85bcf base.json
```
