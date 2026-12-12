# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `a78cea21384479719699dba5e9f22e2cdf58bc65`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48929245460), run:

```sh
git worktree add --detach ../test-head a78cea21384479719699dba5e9f22e2cdf58bc65
python3 experiment.py experiment.json ../test-head a78cea21384479719699dba5e9f22e2cdf58bc65 10f93e789e3f19883ff0d63026a85d5cd67ac08a7d1cf2c7182200ed0f1fbf13 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 10f93e789e3f19883ff0d63026a85d5cd67ac08a7d1cf2c7182200ed0f1fbf13 base.json
```
