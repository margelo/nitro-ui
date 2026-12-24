# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `bc0b07e1de27dbad7b7031ad80605aa7ac025473`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51494057138), run:

```sh
git worktree add --detach ../test-head bc0b07e1de27dbad7b7031ad80605aa7ac025473
python3 experiment.py experiment.json ../test-head bc0b07e1de27dbad7b7031ad80605aa7ac025473 16547e783c692f46e37d5b99b18da4b4bccab46b3eccbadd8442c7bba7ca5cdc head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 16547e783c692f46e37d5b99b18da4b4bccab46b3eccbadd8442c7bba7ca5cdc base.json
```
