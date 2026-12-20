# Reproduce the review experiment

The reviewer ran the same files and commands against base `5f7ab2b223e80ba713054648a569b82134ea9e00` and head `eebd11a03a6fffb03c3ffd87aad15717108d6446`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50600963120), run:

```sh
git worktree add --detach ../test-head eebd11a03a6fffb03c3ffd87aad15717108d6446
python3 experiment.py experiment.json ../test-head eebd11a03a6fffb03c3ffd87aad15717108d6446 fc1275003f14fc511dfd86a2696f7b44fec4aa23eefe1cc40db84af9c4c76746 head.json
git worktree add --detach ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00
python3 experiment.py experiment.json ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00 fc1275003f14fc511dfd86a2696f7b44fec4aa23eefe1cc40db84af9c4c76746 base.json
```
