# Reproduce the review experiment

The reviewer ran the same files and commands against base `77d108972535a3a09133475849a955a9ec456005` and head `c415d1a3b2c3868d4e67dbde695e69f2b67f9c13`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50068513635), run:

```sh
git worktree add --detach ../test-head c415d1a3b2c3868d4e67dbde695e69f2b67f9c13
python3 experiment.py experiment.json ../test-head c415d1a3b2c3868d4e67dbde695e69f2b67f9c13 d6fae5b4f9a9c05919cf195bb37ba9bfdf93ed9add4de6a9194d671500bf4c36 head.json
git worktree add --detach ../test-base 77d108972535a3a09133475849a955a9ec456005
python3 experiment.py experiment.json ../test-base 77d108972535a3a09133475849a955a9ec456005 d6fae5b4f9a9c05919cf195bb37ba9bfdf93ed9add4de6a9194d671500bf4c36 base.json
```
