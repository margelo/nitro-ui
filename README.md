# Reproduce the review experiment

The reviewer ran the same files and commands against base `5f7ab2b223e80ba713054648a569b82134ea9e00` and head `c13a8379b7bd618a2f2d7480b686595f19767a11`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50604344529), run:

```sh
git worktree add --detach ../test-head c13a8379b7bd618a2f2d7480b686595f19767a11
python3 experiment.py experiment.json ../test-head c13a8379b7bd618a2f2d7480b686595f19767a11 998c6847c8ef1d725d300f62fa1da054472381eedce7a9054c8141d740cf7ace head.json
git worktree add --detach ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00
python3 experiment.py experiment.json ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00 998c6847c8ef1d725d300f62fa1da054472381eedce7a9054c8141d740cf7ace base.json
```
