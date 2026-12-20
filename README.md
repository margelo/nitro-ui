# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `9b646eff2c591fa14140fb5b2fb1250610b5a06e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50601235446), run:

```sh
git worktree add --detach ../test-head 9b646eff2c591fa14140fb5b2fb1250610b5a06e
python3 experiment.py experiment.json ../test-head 9b646eff2c591fa14140fb5b2fb1250610b5a06e 225a70efc8e45a48ccc867b8d124977c17ade11ddd9fc11814494d9074763db7 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 225a70efc8e45a48ccc867b8d124977c17ade11ddd9fc11814494d9074763db7 base.json
```
