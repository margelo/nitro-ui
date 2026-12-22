# Reproduce the review experiment

The reviewer ran the same files and commands against base `b57d6576f84948e75253603cbe5ef34d41b68e0b` and head `36c72156d8a5462de3c018e9a896b81b6df4022d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51035797694), run:

```sh
git worktree add --detach ../test-head 36c72156d8a5462de3c018e9a896b81b6df4022d
python3 experiment.py experiment.json ../test-head 36c72156d8a5462de3c018e9a896b81b6df4022d b19b44691b7844186d3c3224837439e1900423450f287219d38a1090b692b999 head.json
git worktree add --detach ../test-base b57d6576f84948e75253603cbe5ef34d41b68e0b
python3 experiment.py experiment.json ../test-base b57d6576f84948e75253603cbe5ef34d41b68e0b b19b44691b7844186d3c3224837439e1900423450f287219d38a1090b692b999 base.json
```
