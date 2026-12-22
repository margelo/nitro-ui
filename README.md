# Reproduce the review experiment

The reviewer ran the same files and commands against base `77846d1f76127f5299903b752654e50d94bfb5ad` and head `d1af88182a18b4da44a304c34c084b12e5b846b9`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51033994437), run:

```sh
git worktree add --detach ../test-head d1af88182a18b4da44a304c34c084b12e5b846b9
python3 experiment.py experiment.json ../test-head d1af88182a18b4da44a304c34c084b12e5b846b9 8f6dd0cd9634a2b51030cfae4bfde223c30b864af09db192f0571e4f627ae95f head.json
git worktree add --detach ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad
python3 experiment.py experiment.json ../test-base 77846d1f76127f5299903b752654e50d94bfb5ad 8f6dd0cd9634a2b51030cfae4bfde223c30b864af09db192f0571e4f627ae95f base.json
```
