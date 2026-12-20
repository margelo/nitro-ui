# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `622e8d9f4c2958cf0e6db2685b6e8428a9f3e5d3`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50595686756), run:

```sh
git worktree add --detach ../test-head 622e8d9f4c2958cf0e6db2685b6e8428a9f3e5d3
python3 experiment.py experiment.json ../test-head 622e8d9f4c2958cf0e6db2685b6e8428a9f3e5d3 6ea52bb05960beccce2ea31cb826238407022a935d891ed92ec0ecb7b156ddb8 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 6ea52bb05960beccce2ea31cb826238407022a935d891ed92ec0ecb7b156ddb8 base.json
```
