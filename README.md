# Reproduce the review experiment

The reviewer ran the same files and commands against base `84d77d3f9ba1d33c8553146f99c587ea452d87fa` and head `2e683e4c323c95356b233eeb7dc83cc40641fe43`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49605233467), run:

```sh
git worktree add --detach ../test-head 2e683e4c323c95356b233eeb7dc83cc40641fe43
python3 experiment.py experiment.json ../test-head 2e683e4c323c95356b233eeb7dc83cc40641fe43 86cb95b015dea9651dd1ca349d33753221966dbaa16119f65afd774f0b038fb6 head.json
git worktree add --detach ../test-base 84d77d3f9ba1d33c8553146f99c587ea452d87fa
python3 experiment.py experiment.json ../test-base 84d77d3f9ba1d33c8553146f99c587ea452d87fa 86cb95b015dea9651dd1ca349d33753221966dbaa16119f65afd774f0b038fb6 base.json
```
