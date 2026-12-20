# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `373fc709176417e02537ee41c51efd32a7e4f73d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50597502132), run:

```sh
git worktree add --detach ../test-head 373fc709176417e02537ee41c51efd32a7e4f73d
python3 experiment.py experiment.json ../test-head 373fc709176417e02537ee41c51efd32a7e4f73d 1fd5daa16484d79af17162972c5a7f43606519d54d943d1fab0a6b0129eb81bb head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 1fd5daa16484d79af17162972c5a7f43606519d54d943d1fab0a6b0129eb81bb base.json
```
