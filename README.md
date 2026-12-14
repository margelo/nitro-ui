# Reproduce the review experiment

The reviewer ran the same files and commands against base `e9c5952b4f85be52e07604900c5ab574521cc2ec` and head `0f52e52aaba72f040d8bdc76c9209664049bfc6f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49348471280), run:

```sh
git worktree add --detach ../test-head 0f52e52aaba72f040d8bdc76c9209664049bfc6f
python3 experiment.py experiment.json ../test-head 0f52e52aaba72f040d8bdc76c9209664049bfc6f d940ada27719796c75fc84d445286d746bac138303434a898781d2b79b75c4e5 head.json
git worktree add --detach ../test-base e9c5952b4f85be52e07604900c5ab574521cc2ec
python3 experiment.py experiment.json ../test-base e9c5952b4f85be52e07604900c5ab574521cc2ec d940ada27719796c75fc84d445286d746bac138303434a898781d2b79b75c4e5 base.json
```
