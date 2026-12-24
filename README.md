# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `bc0b07e1de27dbad7b7031ad80605aa7ac025473`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51487373905), run:

```sh
git worktree add --detach ../test-head bc0b07e1de27dbad7b7031ad80605aa7ac025473
python3 experiment.py experiment.json ../test-head bc0b07e1de27dbad7b7031ad80605aa7ac025473 cdc7ab04cb8733e5bf890a091a2729406b9dcfa47c2e8544e4a2a8ef0fb875e6 head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 cdc7ab04cb8733e5bf890a091a2729406b9dcfa47c2e8544e4a2a8ef0fb875e6 base.json
```
