# Reproduce the review experiment

The reviewer ran the same files and commands against base `cb7cabf9516022b77858ebab3241d6eddad698be` and head `968ea098686ebbd172894c35ae826220389bb802`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49721764871), run:

```sh
git worktree add --detach ../test-head 968ea098686ebbd172894c35ae826220389bb802
python3 experiment.py experiment.json ../test-head 968ea098686ebbd172894c35ae826220389bb802 b7f241af9bd30997d7b0b15876883e88b99161211ea872d507e8718fd5d31c0d head.json
git worktree add --detach ../test-base cb7cabf9516022b77858ebab3241d6eddad698be
python3 experiment.py experiment.json ../test-base cb7cabf9516022b77858ebab3241d6eddad698be b7f241af9bd30997d7b0b15876883e88b99161211ea872d507e8718fd5d31c0d base.json
```
