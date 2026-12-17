# Reproduce the review experiment

The reviewer ran the same files and commands against base `c61e2b26310529b51fae16ee8cfac65a7ac15afa` and head `4428fb8fc0b517b7616b206794439f4572be2c46`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49940074732), run:

```sh
git worktree add --detach ../test-head 4428fb8fc0b517b7616b206794439f4572be2c46
python3 experiment.py experiment.json ../test-head 4428fb8fc0b517b7616b206794439f4572be2c46 fbea592f4c5e08bfdb28116bed85d3f0fcf5255181dde5f0405db96dc812d696 head.json
git worktree add --detach ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa
python3 experiment.py experiment.json ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa fbea592f4c5e08bfdb28116bed85d3f0fcf5255181dde5f0405db96dc812d696 base.json
```
