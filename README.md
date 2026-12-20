# Reproduce the review experiment

The reviewer ran the same files and commands against base `97a5eb05754bac2b56ee200e5dd18a81d4ff3fce` and head `edcf89a744e76f0822814405976c15aaa929f7bd`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50605866353), run:

```sh
git worktree add --detach ../test-head edcf89a744e76f0822814405976c15aaa929f7bd
python3 experiment.py experiment.json ../test-head edcf89a744e76f0822814405976c15aaa929f7bd 25e974ec6e230cb0bfd965ec944e783077a625774e41ff881310d369ff1dfad3 head.json
git worktree add --detach ../test-base 97a5eb05754bac2b56ee200e5dd18a81d4ff3fce
python3 experiment.py experiment.json ../test-base 97a5eb05754bac2b56ee200e5dd18a81d4ff3fce 25e974ec6e230cb0bfd965ec944e783077a625774e41ff881310d369ff1dfad3 base.json
```
