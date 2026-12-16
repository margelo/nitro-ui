# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `c5211134f8bc6b5ac0f0ed2b15a0c9a195d0180f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49723011738), run:

```sh
git worktree add --detach ../test-head c5211134f8bc6b5ac0f0ed2b15a0c9a195d0180f
python3 experiment.py experiment.json ../test-head c5211134f8bc6b5ac0f0ed2b15a0c9a195d0180f b5cb5b6c81b69e68bee9564abfa64f8773fad629d3afc3c8c0f0cca6d3075b7f head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c b5cb5b6c81b69e68bee9564abfa64f8773fad629d3afc3c8c0f0cca6d3075b7f base.json
```
