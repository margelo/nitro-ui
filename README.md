# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `a403a1aa1c2f37c1e148517227907b757d65161d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49309303542), run:

```sh
git worktree add --detach ../test-head a403a1aa1c2f37c1e148517227907b757d65161d
python3 experiment.py experiment.json ../test-head a403a1aa1c2f37c1e148517227907b757d65161d 19d93e5d98eadcce2015b5dcccddbcf1b6625720d4daab15a8d6f0e710c0469c head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 19d93e5d98eadcce2015b5dcccddbcf1b6625720d4daab15a8d6f0e710c0469c base.json
```
