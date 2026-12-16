# Reproduce the review experiment

The reviewer ran the same files and commands against base `41b34919261f3335c791e07bb9b7475199783f51` and head `a4ea3dd415ab4f98089ec678e8f10a80180c17e3`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49833626153), run:

```sh
git worktree add --detach ../test-head a4ea3dd415ab4f98089ec678e8f10a80180c17e3
python3 experiment.py experiment.json ../test-head a4ea3dd415ab4f98089ec678e8f10a80180c17e3 8139ecd174ad2af2a2ee645d99d043a66dabb190ad2623763c3cf0e3926a68b6 head.json
git worktree add --detach ../test-base 41b34919261f3335c791e07bb9b7475199783f51
python3 experiment.py experiment.json ../test-base 41b34919261f3335c791e07bb9b7475199783f51 8139ecd174ad2af2a2ee645d99d043a66dabb190ad2623763c3cf0e3926a68b6 base.json
```
