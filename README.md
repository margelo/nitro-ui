# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `bb625604452aaf9f0ca9636f42824c21bad09356`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50601858394), run:

```sh
git worktree add --detach ../test-head bb625604452aaf9f0ca9636f42824c21bad09356
python3 experiment.py experiment.json ../test-head bb625604452aaf9f0ca9636f42824c21bad09356 9626eff2b657cbb66bdb1f3f0d5a89acf6505a1c39cade14b46fdf0e30400fed head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 9626eff2b657cbb66bdb1f3f0d5a89acf6505a1c39cade14b46fdf0e30400fed base.json
```
