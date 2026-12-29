# Reproduce the review experiment

The reviewer ran the same files and commands against base `d81ca661eef349842ccd55e08619ddf9157124c2` and head `10c3303ad84fee09810c4248977f25ecfdd2d0f8`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52600261369), run:

```sh
git worktree add --detach ../test-head 10c3303ad84fee09810c4248977f25ecfdd2d0f8
python3 experiment.py experiment.json ../test-head 10c3303ad84fee09810c4248977f25ecfdd2d0f8 ce932c2b506bdb766394d000e3bbe6f43852939cd7ad6e27eea783c0300b9b52 head.json
git worktree add --detach ../test-base d81ca661eef349842ccd55e08619ddf9157124c2
python3 experiment.py experiment.json ../test-base d81ca661eef349842ccd55e08619ddf9157124c2 ce932c2b506bdb766394d000e3bbe6f43852939cd7ad6e27eea783c0300b9b52 base.json
```
