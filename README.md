# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `bb625604452aaf9f0ca9636f42824c21bad09356`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50608158521), run:

```sh
git worktree add --detach ../test-head bb625604452aaf9f0ca9636f42824c21bad09356
python3 experiment.py experiment.json ../test-head bb625604452aaf9f0ca9636f42824c21bad09356 ea53db5599520ec6d9443292f758f7fac69b725c887beeddd5378aab81791336 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 ea53db5599520ec6d9443292f758f7fac69b725c887beeddd5378aab81791336 base.json
```
