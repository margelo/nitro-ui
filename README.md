# Reproduce the review experiment

The reviewer ran the same files and commands against base `cf1b2c1e98992d0f823b339cc45531e7bb6ae9a8` and head `5ec0c730431bf6901fd024057c9242e825592d56`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49605098665), run:

```sh
git worktree add --detach ../test-head 5ec0c730431bf6901fd024057c9242e825592d56
python3 experiment.py experiment.json ../test-head 5ec0c730431bf6901fd024057c9242e825592d56 714836572d3f3be6a2902bb0fb067ffaa45b678eb91088b22138604c9dcde6fc head.json
git worktree add --detach ../test-base cf1b2c1e98992d0f823b339cc45531e7bb6ae9a8
python3 experiment.py experiment.json ../test-base cf1b2c1e98992d0f823b339cc45531e7bb6ae9a8 714836572d3f3be6a2902bb0fb067ffaa45b678eb91088b22138604c9dcde6fc base.json
```
