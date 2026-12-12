# Reproduce the review experiment

The reviewer ran the same files and commands against base `8b59809a2c8c3e03183aebce07d9e77bfef9fa1d` and head `729a1392a89a0458814f90467df82dcbaa531b39`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48929160535), run:

```sh
git worktree add --detach ../test-head 729a1392a89a0458814f90467df82dcbaa531b39
python3 experiment.py experiment.json ../test-head 729a1392a89a0458814f90467df82dcbaa531b39 6ca0a1f9fa08ca15bc6371203d3c0dc0700934c18aedd2852e27d457bf2e0c33 head.json
git worktree add --detach ../test-base 8b59809a2c8c3e03183aebce07d9e77bfef9fa1d
python3 experiment.py experiment.json ../test-base 8b59809a2c8c3e03183aebce07d9e77bfef9fa1d 6ca0a1f9fa08ca15bc6371203d3c0dc0700934c18aedd2852e27d457bf2e0c33 base.json
```
