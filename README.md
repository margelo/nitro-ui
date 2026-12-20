# Reproduce the review experiment

The reviewer ran the same files and commands against base `5f7ab2b223e80ba713054648a569b82134ea9e00` and head `c13a8379b7bd618a2f2d7480b686595f19767a11`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50598322090), run:

```sh
git worktree add --detach ../test-head c13a8379b7bd618a2f2d7480b686595f19767a11
python3 experiment.py experiment.json ../test-head c13a8379b7bd618a2f2d7480b686595f19767a11 cc9c7258633e3331770297fca27a1849c9471328a33630249ca732f8945c63dc head.json
git worktree add --detach ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00
python3 experiment.py experiment.json ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00 cc9c7258633e3331770297fca27a1849c9471328a33630249ca732f8945c63dc base.json
```
