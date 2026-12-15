# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `57118d9e87ff0d7a18b90eaa75010fc38e62c967`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49503680595), run:

```sh
git worktree add --detach ../test-head 57118d9e87ff0d7a18b90eaa75010fc38e62c967
python3 experiment.py experiment.json ../test-head 57118d9e87ff0d7a18b90eaa75010fc38e62c967 a55f8b1a86327655e9dcb02fac68a4036148527fe927bea8800c606638f1c6e7 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c a55f8b1a86327655e9dcb02fac68a4036148527fe927bea8800c606638f1c6e7 base.json
```
