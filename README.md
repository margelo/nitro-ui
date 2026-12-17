# Reproduce the review experiment

The reviewer ran the same files and commands against base `35e69f7411f02810cce0fc5949f33a08456b066c` and head `aa5138d4f04c836d2fde61faa7f7898fe1bd3744`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50067483757), run:

```sh
git worktree add --detach ../test-head aa5138d4f04c836d2fde61faa7f7898fe1bd3744
python3 experiment.py experiment.json ../test-head aa5138d4f04c836d2fde61faa7f7898fe1bd3744 96103a2b8cbbb6450f642c0f131c85e9ec8f53a389b13f4063c7d25c63844cc7 head.json
git worktree add --detach ../test-base 35e69f7411f02810cce0fc5949f33a08456b066c
python3 experiment.py experiment.json ../test-base 35e69f7411f02810cce0fc5949f33a08456b066c 96103a2b8cbbb6450f642c0f131c85e9ec8f53a389b13f4063c7d25c63844cc7 base.json
```
