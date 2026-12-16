# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `c5211134f8bc6b5ac0f0ed2b15a0c9a195d0180f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49715882023), run:

```sh
git worktree add --detach ../test-head c5211134f8bc6b5ac0f0ed2b15a0c9a195d0180f
python3 experiment.py experiment.json ../test-head c5211134f8bc6b5ac0f0ed2b15a0c9a195d0180f 59c43a6ef1f508162f27ae414616e40eee399313e03df06e4dd468edb3eb223f head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 59c43a6ef1f508162f27ae414616e40eee399313e03df06e4dd468edb3eb223f base.json
```
