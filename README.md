# Reproduce the review experiment

The reviewer ran the same files and commands against base `ca6a44ba29e74244fe7563f998613d38e93ede13` and head `e57353c94fe9acc0cef7b9910ad74267bd1b4467`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51037685869), run:

```sh
git worktree add --detach ../test-head e57353c94fe9acc0cef7b9910ad74267bd1b4467
python3 experiment.py experiment.json ../test-head e57353c94fe9acc0cef7b9910ad74267bd1b4467 caf8e08daa8d0624fc9cde278a36f23aeda294f41aa6b1747361dc6d4d38d36a head.json
git worktree add --detach ../test-base ca6a44ba29e74244fe7563f998613d38e93ede13
python3 experiment.py experiment.json ../test-base ca6a44ba29e74244fe7563f998613d38e93ede13 caf8e08daa8d0624fc9cde278a36f23aeda294f41aa6b1747361dc6d4d38d36a base.json
```
