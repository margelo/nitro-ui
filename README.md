# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `41f1503b704e7a48564532b54bf77fb909ea8058`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50595118188), run:

```sh
git worktree add --detach ../test-head 41f1503b704e7a48564532b54bf77fb909ea8058
python3 experiment.py experiment.json ../test-head 41f1503b704e7a48564532b54bf77fb909ea8058 1e58ead8d30010c436b2803e5202b7ebd49b063c160f33620a2b2b83d8d5a273 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 1e58ead8d30010c436b2803e5202b7ebd49b063c160f33620a2b2b83d8d5a273 base.json
```
