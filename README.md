# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `2bcd2b8707147d01faf0f3f19e3cdeb68da7b32c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51491840542), run:

```sh
git worktree add --detach ../test-head 2bcd2b8707147d01faf0f3f19e3cdeb68da7b32c
python3 experiment.py experiment.json ../test-head 2bcd2b8707147d01faf0f3f19e3cdeb68da7b32c fa0c695f894eb3f338a286564ee438962f0ad8ec0f0d700b185136876cde698c head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 fa0c695f894eb3f338a286564ee438962f0ad8ec0f0d700b185136876cde698c base.json
```
