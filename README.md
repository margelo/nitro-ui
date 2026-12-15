# Reproduce the review experiment

The reviewer ran the same files and commands against base `301a345f701629770c44c07da9efb9cd3cb9d76b` and head `a49ee71b3edc661219d44c7ea2fc65571b3b3cce`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49591646498), run:

```sh
git worktree add --detach ../test-head a49ee71b3edc661219d44c7ea2fc65571b3b3cce
python3 experiment.py experiment.json ../test-head a49ee71b3edc661219d44c7ea2fc65571b3b3cce 6b95388e74a3b409dba4196deda9cd736300aeda8a8a6e2b1838b03c7193ca38 head.json
git worktree add --detach ../test-base 301a345f701629770c44c07da9efb9cd3cb9d76b
python3 experiment.py experiment.json ../test-base 301a345f701629770c44c07da9efb9cd3cb9d76b 6b95388e74a3b409dba4196deda9cd736300aeda8a8a6e2b1838b03c7193ca38 base.json
```
