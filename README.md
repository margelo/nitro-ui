# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `373fc709176417e02537ee41c51efd32a7e4f73d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50599403531), run:

```sh
git worktree add --detach ../test-head 373fc709176417e02537ee41c51efd32a7e4f73d
python3 experiment.py experiment.json ../test-head 373fc709176417e02537ee41c51efd32a7e4f73d 567ac48b8b0779d72e52d4090445ed3e887fcb77deb68085937f64010d425198 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 567ac48b8b0779d72e52d4090445ed3e887fcb77deb68085937f64010d425198 base.json
```
