# Reproduce the review experiment

The reviewer ran the same files and commands against base `8b59809a2c8c3e03183aebce07d9e77bfef9fa1d` and head `729a1392a89a0458814f90467df82dcbaa531b39`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48930449183), run:

```sh
git worktree add --detach ../test-head 729a1392a89a0458814f90467df82dcbaa531b39
python3 experiment.py experiment.json ../test-head 729a1392a89a0458814f90467df82dcbaa531b39 1b52e6ae93a25c344df639206a3fdadfb0febb8a47fb2d70088596c4d1b86eb8 head.json
git worktree add --detach ../test-base 8b59809a2c8c3e03183aebce07d9e77bfef9fa1d
python3 experiment.py experiment.json ../test-base 8b59809a2c8c3e03183aebce07d9e77bfef9fa1d 1b52e6ae93a25c344df639206a3fdadfb0febb8a47fb2d70088596c4d1b86eb8 base.json
```
