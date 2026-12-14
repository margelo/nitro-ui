# Reproduce the review experiment

The reviewer ran the same files and commands against base `d49de49be0e13522682e62b5d5cc7c73c375021e` and head `e9c5952b4f85be52e07604900c5ab574521cc2ec`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49348034487), run:

```sh
git worktree add --detach ../test-head e9c5952b4f85be52e07604900c5ab574521cc2ec
python3 experiment.py experiment.json ../test-head e9c5952b4f85be52e07604900c5ab574521cc2ec 0385471111e50f1a4b9b35f6e271ecc0cb58063fdc5c3ebb1309c2fc97e0c639 head.json
git worktree add --detach ../test-base d49de49be0e13522682e62b5d5cc7c73c375021e
python3 experiment.py experiment.json ../test-base d49de49be0e13522682e62b5d5cc7c73c375021e 0385471111e50f1a4b9b35f6e271ecc0cb58063fdc5c3ebb1309c2fc97e0c639 base.json
```
