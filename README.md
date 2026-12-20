# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `bb625604452aaf9f0ca9636f42824c21bad09356`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50598076215), run:

```sh
git worktree add --detach ../test-head bb625604452aaf9f0ca9636f42824c21bad09356
python3 experiment.py experiment.json ../test-head bb625604452aaf9f0ca9636f42824c21bad09356 510969f1ec74107cc6e26a5ed6fd35a69cc2c9c316b1290cdb873f6cbf041ef6 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 510969f1ec74107cc6e26a5ed6fd35a69cc2c9c316b1290cdb873f6cbf041ef6 base.json
```
