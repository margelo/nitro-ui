# Reproduce the review experiment

The reviewer ran the same files and commands against base `8e323046f5856e5e81c70e1cc7f22554cb93e3ea` and head `f29de9378fe79613479b0f8e0a6150952f5849d7`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50083642664), run:

```sh
git worktree add --detach ../test-head f29de9378fe79613479b0f8e0a6150952f5849d7
python3 experiment.py experiment.json ../test-head f29de9378fe79613479b0f8e0a6150952f5849d7 209bec86a764c40a433a86b6f42aec2fbc7d7e07ac8de6183fe242af7e23edb2 head.json
git worktree add --detach ../test-base 8e323046f5856e5e81c70e1cc7f22554cb93e3ea
python3 experiment.py experiment.json ../test-base 8e323046f5856e5e81c70e1cc7f22554cb93e3ea 209bec86a764c40a433a86b6f42aec2fbc7d7e07ac8de6183fe242af7e23edb2 base.json
```
