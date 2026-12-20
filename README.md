# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `73cbccade710d446e339fbcbc53ea47340b18e0f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50594717945), run:

```sh
git worktree add --detach ../test-head 73cbccade710d446e339fbcbc53ea47340b18e0f
python3 experiment.py experiment.json ../test-head 73cbccade710d446e339fbcbc53ea47340b18e0f 3e3b06ac067a420f36b4bfdec3d94a4f4befbb84f2d12ea90d1dadbb30c34745 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 3e3b06ac067a420f36b4bfdec3d94a4f4befbb84f2d12ea90d1dadbb30c34745 base.json
```
