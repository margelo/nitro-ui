# Reproduce the review experiment

The reviewer ran the same files and commands against base `8b59809a2c8c3e03183aebce07d9e77bfef9fa1d` and head `729a1392a89a0458814f90467df82dcbaa531b39`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48929935433), run:

```sh
git worktree add --detach ../test-head 729a1392a89a0458814f90467df82dcbaa531b39
python3 experiment.py experiment.json ../test-head 729a1392a89a0458814f90467df82dcbaa531b39 081237ed82244e1dcb084a6de8d7b663e67eec7f1145e52aa2f05fbabf2359c9 head.json
git worktree add --detach ../test-base 8b59809a2c8c3e03183aebce07d9e77bfef9fa1d
python3 experiment.py experiment.json ../test-base 8b59809a2c8c3e03183aebce07d9e77bfef9fa1d 081237ed82244e1dcb084a6de8d7b663e67eec7f1145e52aa2f05fbabf2359c9 base.json
```
