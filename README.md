# Reproduce the review experiment

The reviewer ran the same files and commands against base `0f52e52aaba72f040d8bdc76c9209664049bfc6f` and head `cc328c91659eaa8c3af2f06e73823509dddba9a4`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49356872758), run:

```sh
git worktree add --detach ../test-head cc328c91659eaa8c3af2f06e73823509dddba9a4
python3 experiment.py experiment.json ../test-head cc328c91659eaa8c3af2f06e73823509dddba9a4 71823601cbdf931db22abb759cfe74a8587b97fdf893a4433fcd2b1c25caa040 head.json
git worktree add --detach ../test-base 0f52e52aaba72f040d8bdc76c9209664049bfc6f
python3 experiment.py experiment.json ../test-base 0f52e52aaba72f040d8bdc76c9209664049bfc6f 71823601cbdf931db22abb759cfe74a8587b97fdf893a4433fcd2b1c25caa040 base.json
```
