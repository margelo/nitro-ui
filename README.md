# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `ecaa63ce5de383e71f04fa62f885bf8c90edf39b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48795607225), run:

```sh
git worktree add --detach ../test-head ecaa63ce5de383e71f04fa62f885bf8c90edf39b
python3 experiment.py experiment.json ../test-head ecaa63ce5de383e71f04fa62f885bf8c90edf39b 95e465d2c5c329c5d2ef2fa039b50f19b243a204a7f491a99fe86a5042e8f196 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 95e465d2c5c329c5d2ef2fa039b50f19b243a204a7f491a99fe86a5042e8f196 base.json
```
