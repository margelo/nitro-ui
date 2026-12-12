# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `11c02cd1e1183e464a3067b05d9a5e45e4dbdf55`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48928452829), run:

```sh
git worktree add --detach ../test-head 11c02cd1e1183e464a3067b05d9a5e45e4dbdf55
python3 experiment.py experiment.json ../test-head 11c02cd1e1183e464a3067b05d9a5e45e4dbdf55 a0153758e65a3b824f05bbe9b39a1d36b9f0596ce702df88cb2d6196801e0f91 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 a0153758e65a3b824f05bbe9b39a1d36b9f0596ce702df88cb2d6196801e0f91 base.json
```
