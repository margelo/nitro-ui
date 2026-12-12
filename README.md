# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `11c02cd1e1183e464a3067b05d9a5e45e4dbdf55`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48928826374), run:

```sh
git worktree add --detach ../test-head 11c02cd1e1183e464a3067b05d9a5e45e4dbdf55
python3 experiment.py experiment.json ../test-head 11c02cd1e1183e464a3067b05d9a5e45e4dbdf55 90e58dff9c9461e6022e814955c69cc0a46edc346ab22623dfb4c3d091431f75 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 90e58dff9c9461e6022e814955c69cc0a46edc346ab22623dfb4c3d091431f75 base.json
```
