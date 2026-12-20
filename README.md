# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `41dd4a80715fa2a0b50e80e61106353eb8534f49`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50600011704), run:

```sh
git worktree add --detach ../test-head 41dd4a80715fa2a0b50e80e61106353eb8534f49
python3 experiment.py experiment.json ../test-head 41dd4a80715fa2a0b50e80e61106353eb8534f49 8a5585c3220a2f3f1868ef77a3d73b74e9461de80063f3e4b10d3ebc8ad3d402 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 8a5585c3220a2f3f1868ef77a3d73b74e9461de80063f3e4b10d3ebc8ad3d402 base.json
```
