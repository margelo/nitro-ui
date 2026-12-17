# Reproduce the review experiment

The reviewer ran the same files and commands against base `7bc1c20e7f9ce7de2ee6e2764b45935da62e140c` and head `f038f41f5fb0d28ca62e7f2a13db5e7c64296db8`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50046057899), run:

```sh
git worktree add --detach ../test-head f038f41f5fb0d28ca62e7f2a13db5e7c64296db8
python3 experiment.py experiment.json ../test-head f038f41f5fb0d28ca62e7f2a13db5e7c64296db8 021fa4aa3f0088b959f99f2b45c9084e0681cb4804000c6d781744b0ae1bf71d head.json
git worktree add --detach ../test-base 7bc1c20e7f9ce7de2ee6e2764b45935da62e140c
python3 experiment.py experiment.json ../test-base 7bc1c20e7f9ce7de2ee6e2764b45935da62e140c 021fa4aa3f0088b959f99f2b45c9084e0681cb4804000c6d781744b0ae1bf71d base.json
```
