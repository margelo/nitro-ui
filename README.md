# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `9ddfa668746cca937e6374041557659474051211`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51490671941), run:

```sh
git worktree add --detach ../test-head 9ddfa668746cca937e6374041557659474051211
python3 experiment.py experiment.json ../test-head 9ddfa668746cca937e6374041557659474051211 b7271f8b854aa07bafebb7672d27613b6fc7b33daa8e5adcfaf35d0b0eb85c92 head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 b7271f8b854aa07bafebb7672d27613b6fc7b33daa8e5adcfaf35d0b0eb85c92 base.json
```
