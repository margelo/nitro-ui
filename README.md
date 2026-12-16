# Reproduce the review experiment

The reviewer ran the same files and commands against base `c49e20188244856915ef8590dd69afdc15e05f53` and head `6a43a4a0b0208f5da06226993011b660f86b2b84`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49834679041), run:

```sh
git worktree add --detach ../test-head 6a43a4a0b0208f5da06226993011b660f86b2b84
python3 experiment.py experiment.json ../test-head 6a43a4a0b0208f5da06226993011b660f86b2b84 b9d6853c4eb2c751e5a72263dbfbcdd22d12e7e4292ff69e7962c08cbbb664ae head.json
git worktree add --detach ../test-base c49e20188244856915ef8590dd69afdc15e05f53
python3 experiment.py experiment.json ../test-base c49e20188244856915ef8590dd69afdc15e05f53 b9d6853c4eb2c751e5a72263dbfbcdd22d12e7e4292ff69e7962c08cbbb664ae base.json
```
