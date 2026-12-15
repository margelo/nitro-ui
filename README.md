# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `8a02658a269c400553eba8be70aef58b8799f7b3`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49639129779), run:

```sh
git worktree add --detach ../test-head 8a02658a269c400553eba8be70aef58b8799f7b3
python3 experiment.py experiment.json ../test-head 8a02658a269c400553eba8be70aef58b8799f7b3 cd77ed413aecd3cf14608d24206ff0d4ba026da4f60eaff08ac9741f03fa7e89 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c cd77ed413aecd3cf14608d24206ff0d4ba026da4f60eaff08ac9741f03fa7e89 base.json
```
