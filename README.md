# Reproduce the review experiment

The reviewer ran the same files and commands against base `61458a2c966324a3119f059215aa2d269a2839db` and head `429ffca24283c4ca9856ba95c76b0e0d12067e37`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49832872687), run:

```sh
git worktree add --detach ../test-head 429ffca24283c4ca9856ba95c76b0e0d12067e37
python3 experiment.py experiment.json ../test-head 429ffca24283c4ca9856ba95c76b0e0d12067e37 04b929cb8905f6ae149775b8063e113066fbe28b4d1aa21aa2d9716d1449b68f head.json
git worktree add --detach ../test-base 61458a2c966324a3119f059215aa2d269a2839db
python3 experiment.py experiment.json ../test-base 61458a2c966324a3119f059215aa2d269a2839db 04b929cb8905f6ae149775b8063e113066fbe28b4d1aa21aa2d9716d1449b68f base.json
```
