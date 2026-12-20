# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `b7702fd88b5d366279bb5a9622bee34fe690c5ce`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50598340042), run:

```sh
git worktree add --detach ../test-head b7702fd88b5d366279bb5a9622bee34fe690c5ce
python3 experiment.py experiment.json ../test-head b7702fd88b5d366279bb5a9622bee34fe690c5ce 48a91ac9440cf13a1ed1168ab63470565d9e5b5b8101252e39dcf5de4509ab38 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 48a91ac9440cf13a1ed1168ab63470565d9e5b5b8101252e39dcf5de4509ab38 base.json
```
