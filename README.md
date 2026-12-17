# Reproduce the review experiment

The reviewer ran the same files and commands against base `c341fbc64e574e33517f23e525f449d39f49046f` and head `d773407a60df87dbedad1b812f3115dd48c4b9bd`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50041206682), run:

```sh
git worktree add --detach ../test-head d773407a60df87dbedad1b812f3115dd48c4b9bd
python3 experiment.py experiment.json ../test-head d773407a60df87dbedad1b812f3115dd48c4b9bd 534ca26e6410e2d53bf00a5b56e03f6f5faff3c93a41996f33b95088e158a59c head.json
git worktree add --detach ../test-base c341fbc64e574e33517f23e525f449d39f49046f
python3 experiment.py experiment.json ../test-base c341fbc64e574e33517f23e525f449d39f49046f 534ca26e6410e2d53bf00a5b56e03f6f5faff3c93a41996f33b95088e158a59c base.json
```
