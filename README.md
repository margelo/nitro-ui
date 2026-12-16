# Reproduce the review experiment

The reviewer ran the same files and commands against base `c61e2b26310529b51fae16ee8cfac65a7ac15afa` and head `5d0335ab7c999b3d38f6a22c8f056045e16156c3`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49935376839), run:

```sh
git worktree add --detach ../test-head 5d0335ab7c999b3d38f6a22c8f056045e16156c3
python3 experiment.py experiment.json ../test-head 5d0335ab7c999b3d38f6a22c8f056045e16156c3 bc50e32cb26f7c3fdf7979fc7a04e800c117dc342543387fc5b446e22cb74daf head.json
git worktree add --detach ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa
python3 experiment.py experiment.json ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa bc50e32cb26f7c3fdf7979fc7a04e800c117dc342543387fc5b446e22cb74daf base.json
```
