# Reproduce the review experiment

The reviewer ran the same files and commands against base `9a655d46599db7a2c2ad3b699f7dac803cada39d` and head `4659c2346529155f62a10bb5fc16a7d7264568a7`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49287158303), run:

```sh
git worktree add --detach ../test-head 4659c2346529155f62a10bb5fc16a7d7264568a7
python3 experiment.py experiment.json ../test-head 4659c2346529155f62a10bb5fc16a7d7264568a7 a2d75d9b107a0f0437237dcc7d40e36b67808c227548944ab4eac615dfe785df head.json
git worktree add --detach ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d
python3 experiment.py experiment.json ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d a2d75d9b107a0f0437237dcc7d40e36b67808c227548944ab4eac615dfe785df base.json
```
