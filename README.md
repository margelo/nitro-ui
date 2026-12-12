# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `a78cea21384479719699dba5e9f22e2cdf58bc65`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48931144839), run:

```sh
git worktree add --detach ../test-head a78cea21384479719699dba5e9f22e2cdf58bc65
python3 experiment.py experiment.json ../test-head a78cea21384479719699dba5e9f22e2cdf58bc65 b2572a493920ae7f43f7896f9d10e72243b4c529846ea2e97617c05c02c866c1 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 b2572a493920ae7f43f7896f9d10e72243b4c529846ea2e97617c05c02c866c1 base.json
```
