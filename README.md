# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `97a5eb05754bac2b56ee200e5dd18a81d4ff3fce`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49604883179), run:

```sh
git worktree add --detach ../test-head 97a5eb05754bac2b56ee200e5dd18a81d4ff3fce
python3 experiment.py experiment.json ../test-head 97a5eb05754bac2b56ee200e5dd18a81d4ff3fce dcaa77e9d4c57f45b8095d75c2c877dc838b6602fa91a8d0c654142dae8e9a15 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c dcaa77e9d4c57f45b8095d75c2c877dc838b6602fa91a8d0c654142dae8e9a15 base.json
```
