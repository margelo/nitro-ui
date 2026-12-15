# Reproduce the review experiment

The reviewer ran the same files and commands against base `84d77d3f9ba1d33c8553146f99c587ea452d87fa` and head `2e683e4c323c95356b233eeb7dc83cc40641fe43`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49609639606), run:

```sh
git worktree add --detach ../test-head 2e683e4c323c95356b233eeb7dc83cc40641fe43
python3 experiment.py experiment.json ../test-head 2e683e4c323c95356b233eeb7dc83cc40641fe43 9c0a07c3be878567413cc76670cdbeea531ff534b9a7893cb627ef15cbaa5a1e head.json
git worktree add --detach ../test-base 84d77d3f9ba1d33c8553146f99c587ea452d87fa
python3 experiment.py experiment.json ../test-base 84d77d3f9ba1d33c8553146f99c587ea452d87fa 9c0a07c3be878567413cc76670cdbeea531ff534b9a7893cb627ef15cbaa5a1e base.json
```
