# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `5a89e0c5edfcdd315e1b724eecc5433580607089`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49344950967), run:

```sh
git worktree add --detach ../test-head 5a89e0c5edfcdd315e1b724eecc5433580607089
python3 experiment.py experiment.json ../test-head 5a89e0c5edfcdd315e1b724eecc5433580607089 d6314083cd57371567a1de5fcb404af741206b4f5e572d98c6543823986a1990 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c d6314083cd57371567a1de5fcb404af741206b4f5e572d98c6543823986a1990 base.json
```
