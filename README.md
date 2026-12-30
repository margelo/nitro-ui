# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `6c5ade3ca7cad92e00fcec5cc4e2b61c3bbf0d5c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52686707591), run:

```sh
git worktree add --detach ../test-head 6c5ade3ca7cad92e00fcec5cc4e2b61c3bbf0d5c
python3 experiment.py experiment.json ../test-head 6c5ade3ca7cad92e00fcec5cc4e2b61c3bbf0d5c 180f8bec2bfe36ba11d0183b42ee2b2625a21d38f257d2b84298b7b783704b3f head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 180f8bec2bfe36ba11d0183b42ee2b2625a21d38f257d2b84298b7b783704b3f base.json
```
