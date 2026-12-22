# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `a5c31a6024b79dfa03a472cb23214009e15d04ae`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51176223313), run:

```sh
git worktree add --detach ../test-head a5c31a6024b79dfa03a472cb23214009e15d04ae
python3 experiment.py experiment.json ../test-head a5c31a6024b79dfa03a472cb23214009e15d04ae 6d889c90209fb6d8e000b3fce8c2e9dc9f32afb69ea345f812611d8c07c21adb head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 6d889c90209fb6d8e000b3fce8c2e9dc9f32afb69ea345f812611d8c07c21adb base.json
```
