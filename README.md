# Reproduce the review experiment

The reviewer ran the same files and commands against base `84d77d3f9ba1d33c8553146f99c587ea452d87fa` and head `2e683e4c323c95356b233eeb7dc83cc40641fe43`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49611394351), run:

```sh
git worktree add --detach ../test-head 2e683e4c323c95356b233eeb7dc83cc40641fe43
python3 experiment.py experiment.json ../test-head 2e683e4c323c95356b233eeb7dc83cc40641fe43 9469d4659bf0c21fb4a4036427dfa9585ed62968b8f63e6a706897366d7bb17b head.json
git worktree add --detach ../test-base 84d77d3f9ba1d33c8553146f99c587ea452d87fa
python3 experiment.py experiment.json ../test-base 84d77d3f9ba1d33c8553146f99c587ea452d87fa 9469d4659bf0c21fb4a4036427dfa9585ed62968b8f63e6a706897366d7bb17b base.json
```
