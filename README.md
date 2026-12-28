# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `5d96620164b7892f6d48403ec5e901c5560e9329`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52351720332), run:

```sh
git worktree add --detach ../test-head 5d96620164b7892f6d48403ec5e901c5560e9329
python3 experiment.py experiment.json ../test-head 5d96620164b7892f6d48403ec5e901c5560e9329 7283f4ef945bbef8d40df36ed64e7a2d95664d07d06e715c8ddfb8ad892e3549 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 7283f4ef945bbef8d40df36ed64e7a2d95664d07d06e715c8ddfb8ad892e3549 base.json
```
