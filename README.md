# Reproduce the review experiment

The reviewer ran the same files and commands against base `ca6a44ba29e74244fe7563f998613d38e93ede13` and head `f3711d9f5a19f9b2f05bbdc18e46f21f4ba23edf`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49841487581), run:

```sh
git worktree add --detach ../test-head f3711d9f5a19f9b2f05bbdc18e46f21f4ba23edf
python3 experiment.py experiment.json ../test-head f3711d9f5a19f9b2f05bbdc18e46f21f4ba23edf 641b03a380554f0e2dc7a0c8b6b0e8ad568c19e14ca510ab5807807996428796 head.json
git worktree add --detach ../test-base ca6a44ba29e74244fe7563f998613d38e93ede13
python3 experiment.py experiment.json ../test-base ca6a44ba29e74244fe7563f998613d38e93ede13 641b03a380554f0e2dc7a0c8b6b0e8ad568c19e14ca510ab5807807996428796 base.json
```
