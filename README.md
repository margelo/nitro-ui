# Reproduce the review experiment

The reviewer ran the same files and commands against base `97a5eb05754bac2b56ee200e5dd18a81d4ff3fce` and head `edcf89a744e76f0822814405976c15aaa929f7bd`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50599653637), run:

```sh
git worktree add --detach ../test-head edcf89a744e76f0822814405976c15aaa929f7bd
python3 experiment.py experiment.json ../test-head edcf89a744e76f0822814405976c15aaa929f7bd 2d2c9bb2e77b2433b2074b6e510eeb14739604166746cb629b7f762a9cc0c4c4 head.json
git worktree add --detach ../test-base 97a5eb05754bac2b56ee200e5dd18a81d4ff3fce
python3 experiment.py experiment.json ../test-base 97a5eb05754bac2b56ee200e5dd18a81d4ff3fce 2d2c9bb2e77b2433b2074b6e510eeb14739604166746cb629b7f762a9cc0c4c4 base.json
```
