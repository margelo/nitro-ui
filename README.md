# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `fef7083d9365a951bd4a3b1e3057a90f50fd7435`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51241478390), run:

```sh
git worktree add --detach ../test-head fef7083d9365a951bd4a3b1e3057a90f50fd7435
python3 experiment.py experiment.json ../test-head fef7083d9365a951bd4a3b1e3057a90f50fd7435 8c0c44baa33118392c8101588cc6f813eee55acb3515a18f3323a74e6ef4df5a head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 8c0c44baa33118392c8101588cc6f813eee55acb3515a18f3323a74e6ef4df5a base.json
```
