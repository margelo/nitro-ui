# Reproduce the review experiment

The reviewer ran the same files and commands against base `c61e2b26310529b51fae16ee8cfac65a7ac15afa` and head `bc53d396a7508f66f52ae451a8531bfff1177ad1`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50036166900), run:

```sh
git worktree add --detach ../test-head bc53d396a7508f66f52ae451a8531bfff1177ad1
python3 experiment.py experiment.json ../test-head bc53d396a7508f66f52ae451a8531bfff1177ad1 300480d0e547eda49e3d7234cfeb4213ea34adcd369b772b850f7994853ad0cc head.json
git worktree add --detach ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa
python3 experiment.py experiment.json ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa 300480d0e547eda49e3d7234cfeb4213ea34adcd369b772b850f7994853ad0cc base.json
```
