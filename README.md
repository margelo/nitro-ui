# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `e20667f34e1e9f27fcf446d87c06c249dd38db3e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50660111613), run:

```sh
git worktree add --detach ../test-head e20667f34e1e9f27fcf446d87c06c249dd38db3e
python3 experiment.py experiment.json ../test-head e20667f34e1e9f27fcf446d87c06c249dd38db3e 3a5171672e5c6ab3fe7c17bb4465b4794e5fd5e25e53fb382325a2131333553c head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad 3a5171672e5c6ab3fe7c17bb4465b4794e5fd5e25e53fb382325a2131333553c base.json
```
