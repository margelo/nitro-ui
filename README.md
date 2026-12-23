# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `af709594b8e1b45908e0cf39f1ce032ba27b8537`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51241711027), run:

```sh
git worktree add --detach ../test-head af709594b8e1b45908e0cf39f1ce032ba27b8537
python3 experiment.py experiment.json ../test-head af709594b8e1b45908e0cf39f1ce032ba27b8537 d9d2ee2c357bb3b56c40aba53cd4667bd713b7272b7f5f9615009851fd87e7f9 head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 d9d2ee2c357bb3b56c40aba53cd4667bd713b7272b7f5f9615009851fd87e7f9 base.json
```
