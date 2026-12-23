# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `b8134fbd005ba630306aaa21fe5da7bcbffa8273`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51319359520), run:

```sh
git worktree add --detach ../test-head b8134fbd005ba630306aaa21fe5da7bcbffa8273
python3 experiment.py experiment.json ../test-head b8134fbd005ba630306aaa21fe5da7bcbffa8273 439524671f37da6a6baa3f517dede870a886363d37e47be49e8fceaba587e6ef head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 439524671f37da6a6baa3f517dede870a886363d37e47be49e8fceaba587e6ef base.json
```
