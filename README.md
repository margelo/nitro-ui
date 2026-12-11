# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `3a01290ba3bb13b9423c0ed147b89f6f46d1755e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48822884258), run:

```sh
git worktree add --detach ../test-head 3a01290ba3bb13b9423c0ed147b89f6f46d1755e
python3 experiment.py experiment.json ../test-head 3a01290ba3bb13b9423c0ed147b89f6f46d1755e 0af93c9dfeb653f028bf08280dbe6badbce8a7b70f3614daad41e7db0d07578b head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 0af93c9dfeb653f028bf08280dbe6badbce8a7b70f3614daad41e7db0d07578b base.json
```
