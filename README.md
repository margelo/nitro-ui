# Reproduce the review experiment

The reviewer ran the same files and commands against base `0f52e52aaba72f040d8bdc76c9209664049bfc6f` and head `cc328c91659eaa8c3af2f06e73823509dddba9a4`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49352830339), run:

```sh
git worktree add --detach ../test-head cc328c91659eaa8c3af2f06e73823509dddba9a4
python3 experiment.py experiment.json ../test-head cc328c91659eaa8c3af2f06e73823509dddba9a4 96c256eeaf7aa247889af7ed62368c1f47ede77237d228564b36bb2e701135e3 head.json
git worktree add --detach ../test-base 0f52e52aaba72f040d8bdc76c9209664049bfc6f
python3 experiment.py experiment.json ../test-base 0f52e52aaba72f040d8bdc76c9209664049bfc6f 96c256eeaf7aa247889af7ed62368c1f47ede77237d228564b36bb2e701135e3 base.json
```
