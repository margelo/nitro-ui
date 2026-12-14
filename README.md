# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `22284e1ac41416c3c562a648a911bc6ca395c20a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49359227482), run:

```sh
git worktree add --detach ../test-head 22284e1ac41416c3c562a648a911bc6ca395c20a
python3 experiment.py experiment.json ../test-head 22284e1ac41416c3c562a648a911bc6ca395c20a 4f00c1b2a26da2c3c40285213ad2695a83b09510a2a4298182c5d8ceb5a2a0f9 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 4f00c1b2a26da2c3c40285213ad2695a83b09510a2a4298182c5d8ceb5a2a0f9 base.json
```
