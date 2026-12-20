# Reproduce the review experiment

The reviewer ran the same files and commands against base `5f7ab2b223e80ba713054648a569b82134ea9e00` and head `24163bb00bdc0a7f1dc8dba710a38df8f454abe0`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50601606988), run:

```sh
git worktree add --detach ../test-head 24163bb00bdc0a7f1dc8dba710a38df8f454abe0
python3 experiment.py experiment.json ../test-head 24163bb00bdc0a7f1dc8dba710a38df8f454abe0 e86921067c5140e73b66309eb3097f4784b2e0692741e2f88303ce37462d9b94 head.json
git worktree add --detach ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00
python3 experiment.py experiment.json ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00 e86921067c5140e73b66309eb3097f4784b2e0692741e2f88303ce37462d9b94 base.json
```
