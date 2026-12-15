# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `d6a60a68181c50fda02ace130ed8cb5f60df5d18`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49506112758), run:

```sh
git worktree add --detach ../test-head d6a60a68181c50fda02ace130ed8cb5f60df5d18
python3 experiment.py experiment.json ../test-head d6a60a68181c50fda02ace130ed8cb5f60df5d18 a963a03efd6471b7ccf084d333d22613c884cb989d702dea6a11b09a33091fc2 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c a963a03efd6471b7ccf084d333d22613c884cb989d702dea6a11b09a33091fc2 base.json
```
