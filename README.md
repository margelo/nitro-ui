# Reproduce the review experiment

The reviewer ran the same files and commands against base `fe675dd86ce99036f375a98924fe738050bc17d1` and head `9e0df69efee6597272aeca24490c88af6955ba50`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51045789030), run:

```sh
git worktree add --detach ../test-head 9e0df69efee6597272aeca24490c88af6955ba50
python3 experiment.py experiment.json ../test-head 9e0df69efee6597272aeca24490c88af6955ba50 1318a2e69c3df3f5da2ef4bd27d488630af0a717197bf1066d77646b3bb8b31a head.json
git worktree add --detach ../test-base fe675dd86ce99036f375a98924fe738050bc17d1
python3 experiment.py experiment.json ../test-base fe675dd86ce99036f375a98924fe738050bc17d1 1318a2e69c3df3f5da2ef4bd27d488630af0a717197bf1066d77646b3bb8b31a base.json
```
