# Reproduce the review experiment

The reviewer ran the same files and commands against base `9a655d46599db7a2c2ad3b699f7dac803cada39d` and head `94c33f0493c05e0c77a2dc7b6cd8909d3bc038fd`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49272130163), run:

```sh
git worktree add --detach ../test-head 94c33f0493c05e0c77a2dc7b6cd8909d3bc038fd
python3 experiment.py experiment.json ../test-head 94c33f0493c05e0c77a2dc7b6cd8909d3bc038fd bc870e78b6bb4e7103f6afc362e5dd93ad2cb0a795ad1512b0511be34b9213fb head.json
git worktree add --detach ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d
python3 experiment.py experiment.json ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d bc870e78b6bb4e7103f6afc362e5dd93ad2cb0a795ad1512b0511be34b9213fb base.json
```
