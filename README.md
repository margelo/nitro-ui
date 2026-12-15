# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `56d2ca3213deb7fb0557e490cbfa2d9a6037a4a7`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49458124569), run:

```sh
git worktree add --detach ../test-head 56d2ca3213deb7fb0557e490cbfa2d9a6037a4a7
python3 experiment.py experiment.json ../test-head 56d2ca3213deb7fb0557e490cbfa2d9a6037a4a7 ab5baa5a982f3e313eb5154ac910f49afd7a41f49592e1d869b80c6236e624f2 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c ab5baa5a982f3e313eb5154ac910f49afd7a41f49592e1d869b80c6236e624f2 base.json
```
