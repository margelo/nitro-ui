# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `6c5ade3ca7cad92e00fcec5cc4e2b61c3bbf0d5c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52688363183), run:

```sh
git worktree add --detach ../test-head 6c5ade3ca7cad92e00fcec5cc4e2b61c3bbf0d5c
python3 experiment.py experiment.json ../test-head 6c5ade3ca7cad92e00fcec5cc4e2b61c3bbf0d5c f19326f87c28d5c70f5530d929165164773bd6776712b60df3ec1c41d9dddb18 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e f19326f87c28d5c70f5530d929165164773bd6776712b60df3ec1c41d9dddb18 base.json
```
