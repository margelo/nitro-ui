# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `4a9bc7e95141cc34072d6669a7a071b15bd6e763`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50603577215), run:

```sh
git worktree add --detach ../test-head 4a9bc7e95141cc34072d6669a7a071b15bd6e763
python3 experiment.py experiment.json ../test-head 4a9bc7e95141cc34072d6669a7a071b15bd6e763 1ccbd6741ca5c1084db11c7986fd8a7cdd71419e754e908f6f7d19596d124239 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 1ccbd6741ca5c1084db11c7986fd8a7cdd71419e754e908f6f7d19596d124239 base.json
```
