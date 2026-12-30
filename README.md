# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `109b499b1db7182f5aed9911ca3c14103338f530`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52689093158), run:

```sh
git worktree add --detach ../test-head 109b499b1db7182f5aed9911ca3c14103338f530
python3 experiment.py experiment.json ../test-head 109b499b1db7182f5aed9911ca3c14103338f530 540627e51a9ceee2da34f9c65dbd2d770f1f398312af9c81c5480606c293a2cd head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 540627e51a9ceee2da34f9c65dbd2d770f1f398312af9c81c5480606c293a2cd base.json
```
