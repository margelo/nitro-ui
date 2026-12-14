# Reproduce the review experiment

The reviewer ran the same files and commands against base `9a655d46599db7a2c2ad3b699f7dac803cada39d` and head `4659c2346529155f62a10bb5fc16a7d7264568a7`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49284939536), run:

```sh
git worktree add --detach ../test-head 4659c2346529155f62a10bb5fc16a7d7264568a7
python3 experiment.py experiment.json ../test-head 4659c2346529155f62a10bb5fc16a7d7264568a7 b00d225e17c9aba5ee039bbc3cf4ac39be3935f9c7c15250b8370a45e2c19635 head.json
git worktree add --detach ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d
python3 experiment.py experiment.json ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d b00d225e17c9aba5ee039bbc3cf4ac39be3935f9c7c15250b8370a45e2c19635 base.json
```
