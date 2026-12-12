# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `a78cea21384479719699dba5e9f22e2cdf58bc65`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48927490264), run:

```sh
git worktree add --detach ../test-head a78cea21384479719699dba5e9f22e2cdf58bc65
python3 experiment.py experiment.json ../test-head a78cea21384479719699dba5e9f22e2cdf58bc65 9cfebf6134633479ec24e60230e742861735b15fa7f77ee07508dda74e080de0 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 9cfebf6134633479ec24e60230e742861735b15fa7f77ee07508dda74e080de0 base.json
```
