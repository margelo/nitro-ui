# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `fcbe96c3fa7ab480b13390bb58c3de665fcdc834`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48927780923), run:

```sh
git worktree add --detach ../test-head fcbe96c3fa7ab480b13390bb58c3de665fcdc834
python3 experiment.py experiment.json ../test-head fcbe96c3fa7ab480b13390bb58c3de665fcdc834 03c9c21a5554a0b89ec3042278dd99b5363eb61df03cce53dfd8a14af4741d7b head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 03c9c21a5554a0b89ec3042278dd99b5363eb61df03cce53dfd8a14af4741d7b base.json
```
