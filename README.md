# Reproduce the review experiment

The reviewer ran the same files and commands against base `fe72acc280bdeda86f7c2f37bc78157cbe418186` and head `17155347394a00e41f06b7f1d2fefbf96dc3bccc`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50084182067), run:

```sh
git worktree add --detach ../test-head 17155347394a00e41f06b7f1d2fefbf96dc3bccc
python3 experiment.py experiment.json ../test-head 17155347394a00e41f06b7f1d2fefbf96dc3bccc 69cee0f286acf4b195bb14c3e0e9d4bfbbbf4e73c4bd80549d0b3506935517a3 head.json
git worktree add --detach ../test-base fe72acc280bdeda86f7c2f37bc78157cbe418186
python3 experiment.py experiment.json ../test-base fe72acc280bdeda86f7c2f37bc78157cbe418186 69cee0f286acf4b195bb14c3e0e9d4bfbbbf4e73c4bd80549d0b3506935517a3 base.json
```
