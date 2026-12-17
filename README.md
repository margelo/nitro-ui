# Reproduce the review experiment

The reviewer ran the same files and commands against base `a6efd1778ae74373df099fc07e9139806baaf9fd` and head `96e596376859220e1f525fb4c33c2344899f19d9`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49833765991), run:

```sh
git worktree add --detach ../test-head 96e596376859220e1f525fb4c33c2344899f19d9
python3 experiment.py experiment.json ../test-head 96e596376859220e1f525fb4c33c2344899f19d9 4cf6e07e6856c86f13f8582a39d7e87441aed4acf1de526b425c3cf1009eec76 head.json
git worktree add --detach ../test-base a6efd1778ae74373df099fc07e9139806baaf9fd
python3 experiment.py experiment.json ../test-base a6efd1778ae74373df099fc07e9139806baaf9fd 4cf6e07e6856c86f13f8582a39d7e87441aed4acf1de526b425c3cf1009eec76 base.json
```
