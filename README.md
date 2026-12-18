# Reproduce the review experiment

The reviewer ran the same files and commands against base `7bc1c20e7f9ce7de2ee6e2764b45935da62e140c` and head `f038f41f5fb0d28ca62e7f2a13db5e7c64296db8`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50047238258), run:

```sh
git worktree add --detach ../test-head f038f41f5fb0d28ca62e7f2a13db5e7c64296db8
python3 experiment.py experiment.json ../test-head f038f41f5fb0d28ca62e7f2a13db5e7c64296db8 6e32182421dea2953130796df6f6d5a7e87d5c960c89e09f969264e3c5978fa8 head.json
git worktree add --detach ../test-base 7bc1c20e7f9ce7de2ee6e2764b45935da62e140c
python3 experiment.py experiment.json ../test-base 7bc1c20e7f9ce7de2ee6e2764b45935da62e140c 6e32182421dea2953130796df6f6d5a7e87d5c960c89e09f969264e3c5978fa8 base.json
```
