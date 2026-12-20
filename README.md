# Reproduce the review experiment

The reviewer ran the same files and commands against base `97a5eb05754bac2b56ee200e5dd18a81d4ff3fce` and head `edcf89a744e76f0822814405976c15aaa929f7bd`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50603986922), run:

```sh
git worktree add --detach ../test-head edcf89a744e76f0822814405976c15aaa929f7bd
python3 experiment.py experiment.json ../test-head edcf89a744e76f0822814405976c15aaa929f7bd d0f4078dde476cff1ec72ac38f673c9bcc5f76665a37bef5c41978c3eb22b54d head.json
git worktree add --detach ../test-base 97a5eb05754bac2b56ee200e5dd18a81d4ff3fce
python3 experiment.py experiment.json ../test-base 97a5eb05754bac2b56ee200e5dd18a81d4ff3fce d0f4078dde476cff1ec72ac38f673c9bcc5f76665a37bef5c41978c3eb22b54d base.json
```
