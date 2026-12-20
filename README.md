# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `7f7dfe77919e5c93677f587f61ea179e251f2eb1`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50679681425), run:

```sh
git worktree add --detach ../test-head 7f7dfe77919e5c93677f587f61ea179e251f2eb1
python3 experiment.py experiment.json ../test-head 7f7dfe77919e5c93677f587f61ea179e251f2eb1 d1b3f896fd56a9248d7f2b70fbf125e344720807726332ff59087c9d5efeed1c head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad d1b3f896fd56a9248d7f2b70fbf125e344720807726332ff59087c9d5efeed1c base.json
```
