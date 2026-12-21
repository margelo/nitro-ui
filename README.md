# Reproduce the review experiment

The reviewer ran the same files and commands against base `f3711d9f5a19f9b2f05bbdc18e46f21f4ba23edf` and head `cca6961d27133fdbb075d2e491cb8d4f16e4302e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50783962617), run:

```sh
git worktree add --detach ../test-head cca6961d27133fdbb075d2e491cb8d4f16e4302e
python3 experiment.py experiment.json ../test-head cca6961d27133fdbb075d2e491cb8d4f16e4302e 96ad4bea1094f9c349446e7cb8997d7cba9d73089dfb37cc23f1c08871c9ebbb head.json
git worktree add --detach ../test-base f3711d9f5a19f9b2f05bbdc18e46f21f4ba23edf
python3 experiment.py experiment.json ../test-base f3711d9f5a19f9b2f05bbdc18e46f21f4ba23edf 96ad4bea1094f9c349446e7cb8997d7cba9d73089dfb37cc23f1c08871c9ebbb base.json
```
