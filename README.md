# Reproduce the review experiment

The reviewer ran the same files and commands against base `c8d436b8f2fe41bc700abc6279a142fc60114bd0` and head `4df835ef1fb8c1a74682f7d5f5126d02cde9273e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49601793258), run:

```sh
git worktree add --detach ../test-head 4df835ef1fb8c1a74682f7d5f5126d02cde9273e
python3 experiment.py experiment.json ../test-head 4df835ef1fb8c1a74682f7d5f5126d02cde9273e f69f390eb03bd8d75334fb232e41abc31614ea8902256e8842c04f61c3a3326c head.json
git worktree add --detach ../test-base c8d436b8f2fe41bc700abc6279a142fc60114bd0
python3 experiment.py experiment.json ../test-base c8d436b8f2fe41bc700abc6279a142fc60114bd0 f69f390eb03bd8d75334fb232e41abc31614ea8902256e8842c04f61c3a3326c base.json
```
