# Reproduce the review experiment

The reviewer ran the same files and commands against base `9a655d46599db7a2c2ad3b699f7dac803cada39d` and head `94c33f0493c05e0c77a2dc7b6cd8909d3bc038fd`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49277223474), run:

```sh
git worktree add --detach ../test-head 94c33f0493c05e0c77a2dc7b6cd8909d3bc038fd
python3 experiment.py experiment.json ../test-head 94c33f0493c05e0c77a2dc7b6cd8909d3bc038fd e3c114a4f9cbdfa5f59d6517917962824fa094c7d1f593c449668cafe784efa1 head.json
git worktree add --detach ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d
python3 experiment.py experiment.json ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d e3c114a4f9cbdfa5f59d6517917962824fa094c7d1f593c449668cafe784efa1 base.json
```
