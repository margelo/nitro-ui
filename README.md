# Reproduce the review experiment

The reviewer ran the same files and commands against base `7e6ed69f7796cec4cf33910d144e76e60e3b7dbf` and head `a0736a9ad644db8b5f41be8fd66ccbd7966098bd`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49611222651), run:

```sh
git worktree add --detach ../test-head a0736a9ad644db8b5f41be8fd66ccbd7966098bd
python3 experiment.py experiment.json ../test-head a0736a9ad644db8b5f41be8fd66ccbd7966098bd 2308aab737700fdf8de2cf04241760b5906ed22cd897df208f082238f4a072fa head.json
git worktree add --detach ../test-base 7e6ed69f7796cec4cf33910d144e76e60e3b7dbf
python3 experiment.py experiment.json ../test-base 7e6ed69f7796cec4cf33910d144e76e60e3b7dbf 2308aab737700fdf8de2cf04241760b5906ed22cd897df208f082238f4a072fa base.json
```
