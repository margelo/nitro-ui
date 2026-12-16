# Reproduce the review experiment

The reviewer ran the same files and commands against base `c61e2b26310529b51fae16ee8cfac65a7ac15afa` and head `a403a1aa1c2f37c1e148517227907b757d65161d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49921797739), run:

```sh
git worktree add --detach ../test-head a403a1aa1c2f37c1e148517227907b757d65161d
python3 experiment.py experiment.json ../test-head a403a1aa1c2f37c1e148517227907b757d65161d 36785164d4e7955180f5d2bbfd41e9240baee9b9693827144b75aef9ea99d5d8 head.json
git worktree add --detach ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa
python3 experiment.py experiment.json ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa 36785164d4e7955180f5d2bbfd41e9240baee9b9693827144b75aef9ea99d5d8 base.json
```
