# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `cb7cabf9516022b77858ebab3241d6eddad698be`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49357722889), run:

```sh
git worktree add --detach ../test-head cb7cabf9516022b77858ebab3241d6eddad698be
python3 experiment.py experiment.json ../test-head cb7cabf9516022b77858ebab3241d6eddad698be 85aff959af454c1c1b419ec3e4dc67c55bec498db0005ec70468edba680e36f3 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 85aff959af454c1c1b419ec3e4dc67c55bec498db0005ec70468edba680e36f3 base.json
```
