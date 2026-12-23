# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `af709594b8e1b45908e0cf39f1ce032ba27b8537`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51242436028), run:

```sh
git worktree add --detach ../test-head af709594b8e1b45908e0cf39f1ce032ba27b8537
python3 experiment.py experiment.json ../test-head af709594b8e1b45908e0cf39f1ce032ba27b8537 6da9438e39a87c15f3b5efb7c79db148b51b4816efd6e6f9bd6356c008eab542 head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 6da9438e39a87c15f3b5efb7c79db148b51b4816efd6e6f9bd6356c008eab542 base.json
```
