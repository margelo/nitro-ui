# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `ca75f52ce07069094293d053321c4d15f65bae11`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48926895568), run:

```sh
git worktree add --detach ../test-head ca75f52ce07069094293d053321c4d15f65bae11
python3 experiment.py experiment.json ../test-head ca75f52ce07069094293d053321c4d15f65bae11 9a2ca3d8dbcdf2d0df4b991723a046468aaab65a4095e5b9c1dd89c4663b7a11 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 9a2ca3d8dbcdf2d0df4b991723a046468aaab65a4095e5b9c1dd89c4663b7a11 base.json
```
