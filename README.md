# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `ecaa63ce5de383e71f04fa62f885bf8c90edf39b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48796003157), run:

```sh
git worktree add --detach ../test-head ecaa63ce5de383e71f04fa62f885bf8c90edf39b
python3 experiment.py experiment.json ../test-head ecaa63ce5de383e71f04fa62f885bf8c90edf39b 510e0acccf5beb6bb97d14f7d18cc9c61b0f49e7067be8ba56995b8486c1d585 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 510e0acccf5beb6bb97d14f7d18cc9c61b0f49e7067be8ba56995b8486c1d585 base.json
```
