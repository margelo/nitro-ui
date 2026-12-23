# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `af709594b8e1b45908e0cf39f1ce032ba27b8537`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51247289392), run:

```sh
git worktree add --detach ../test-head af709594b8e1b45908e0cf39f1ce032ba27b8537
python3 experiment.py experiment.json ../test-head af709594b8e1b45908e0cf39f1ce032ba27b8537 7e9c94c567a89583c160a721fe95443db5a8a2b16bb33ba869eaf0d778acd299 head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 7e9c94c567a89583c160a721fe95443db5a8a2b16bb33ba869eaf0d778acd299 base.json
```
