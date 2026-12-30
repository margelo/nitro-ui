# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `5adf29832e0e5de8e1f35c89a8d6251090e47496`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52697674976), run:

```sh
git worktree add --detach ../test-head 5adf29832e0e5de8e1f35c89a8d6251090e47496
python3 experiment.py experiment.json ../test-head 5adf29832e0e5de8e1f35c89a8d6251090e47496 d565bd982d37e751ff629fea043dc12847417c1317a1bf314d379d3040313c9f head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e d565bd982d37e751ff629fea043dc12847417c1317a1bf314d379d3040313c9f base.json
```
