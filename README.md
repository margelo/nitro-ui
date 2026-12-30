# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `109b499b1db7182f5aed9911ca3c14103338f530`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52685062215), run:

```sh
git worktree add --detach ../test-head 109b499b1db7182f5aed9911ca3c14103338f530
python3 experiment.py experiment.json ../test-head 109b499b1db7182f5aed9911ca3c14103338f530 0f8143f65c0eeb06634c1624ea53ea11504a9630cc24dc2f0edf104d2223ddd1 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 0f8143f65c0eeb06634c1624ea53ea11504a9630cc24dc2f0edf104d2223ddd1 base.json
```
