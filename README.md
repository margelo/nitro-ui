# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `de2f46e393d5ead4b3e1c7b92ed7a122546a9692`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49714447016), run:

```sh
git worktree add --detach ../test-head de2f46e393d5ead4b3e1c7b92ed7a122546a9692
python3 experiment.py experiment.json ../test-head de2f46e393d5ead4b3e1c7b92ed7a122546a9692 cb8ac099951b06aa7bc81d388bd01051d057569202c0f34be8bed8a89e5a355c head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c cb8ac099951b06aa7bc81d388bd01051d057569202c0f34be8bed8a89e5a355c base.json
```
