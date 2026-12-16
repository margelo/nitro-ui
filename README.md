# Reproduce the review experiment

The reviewer ran the same files and commands against base `bed0713521c7242e7799502495162e5f6b03e52c` and head `c249eef834d92bf03ac5e307c3a418bb29393443`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49901581289), run:

```sh
git worktree add --detach ../test-head c249eef834d92bf03ac5e307c3a418bb29393443
python3 experiment.py experiment.json ../test-head c249eef834d92bf03ac5e307c3a418bb29393443 51b5ad73a66f084fbcf88c61b555eea59c3ef051669d1525a34f3e921605e5ca head.json
git worktree add --detach ../test-base bed0713521c7242e7799502495162e5f6b03e52c
python3 experiment.py experiment.json ../test-base bed0713521c7242e7799502495162e5f6b03e52c 51b5ad73a66f084fbcf88c61b555eea59c3ef051669d1525a34f3e921605e5ca base.json
```
