# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `f756ef6fa6b3e44300b6a8907c238ac01868c8a0`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49580570322), run:

```sh
git worktree add --detach ../test-head f756ef6fa6b3e44300b6a8907c238ac01868c8a0
python3 experiment.py experiment.json ../test-head f756ef6fa6b3e44300b6a8907c238ac01868c8a0 ce57d647b4bb2f660f387ed9864c03f5075dd5851c820f1c6b92f24f8bad74ec head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c ce57d647b4bb2f660f387ed9864c03f5075dd5851c820f1c6b92f24f8bad74ec base.json
```
