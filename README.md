# Reproduce the review experiment

The reviewer ran the same files and commands against base `7e6ed69f7796cec4cf33910d144e76e60e3b7dbf` and head `a0736a9ad644db8b5f41be8fd66ccbd7966098bd`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49605959385), run:

```sh
git worktree add --detach ../test-head a0736a9ad644db8b5f41be8fd66ccbd7966098bd
python3 experiment.py experiment.json ../test-head a0736a9ad644db8b5f41be8fd66ccbd7966098bd d2a9be395277a34e638a11ba544b5c68694e391ccf00b04a1c1beb87d3f9cf8d head.json
git worktree add --detach ../test-base 7e6ed69f7796cec4cf33910d144e76e60e3b7dbf
python3 experiment.py experiment.json ../test-base 7e6ed69f7796cec4cf33910d144e76e60e3b7dbf d2a9be395277a34e638a11ba544b5c68694e391ccf00b04a1c1beb87d3f9cf8d base.json
```
