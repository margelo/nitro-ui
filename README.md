# Reproduce the review experiment

The reviewer ran the same files and commands against base `ca6a44ba29e74244fe7563f998613d38e93ede13` and head `e57353c94fe9acc0cef7b9910ad74267bd1b4467`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50783766907), run:

```sh
git worktree add --detach ../test-head e57353c94fe9acc0cef7b9910ad74267bd1b4467
python3 experiment.py experiment.json ../test-head e57353c94fe9acc0cef7b9910ad74267bd1b4467 a6f7d0a1b198c7af3da480d2cc0e5f56c4fa8580e8bd491a6a79eb5efb06785e head.json
git worktree add --detach ../test-base ca6a44ba29e74244fe7563f998613d38e93ede13
python3 experiment.py experiment.json ../test-base ca6a44ba29e74244fe7563f998613d38e93ede13 a6f7d0a1b198c7af3da480d2cc0e5f56c4fa8580e8bd491a6a79eb5efb06785e base.json
```
