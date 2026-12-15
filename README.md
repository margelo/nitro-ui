# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `57118d9e87ff0d7a18b90eaa75010fc38e62c967`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49505014192), run:

```sh
git worktree add --detach ../test-head 57118d9e87ff0d7a18b90eaa75010fc38e62c967
python3 experiment.py experiment.json ../test-head 57118d9e87ff0d7a18b90eaa75010fc38e62c967 4228163fa8450d7c3a252307320d330ba1a5816c6bde512cd0400d6a8faac3af head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 4228163fa8450d7c3a252307320d330ba1a5816c6bde512cd0400d6a8faac3af base.json
```
