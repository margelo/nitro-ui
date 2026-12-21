# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `8ae62abf0be0e4f20d57a91c42705e57c50b3495`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50787150957), run:

```sh
git worktree add --detach ../test-head 8ae62abf0be0e4f20d57a91c42705e57c50b3495
python3 experiment.py experiment.json ../test-head 8ae62abf0be0e4f20d57a91c42705e57c50b3495 dff557f36e46174f890451719085f650b072849f764f8af715d9d8b9e0468bbf head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad dff557f36e46174f890451719085f650b072849f764f8af715d9d8b9e0468bbf base.json
```
