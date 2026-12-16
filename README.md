# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `e1f5a578d2866e96e0a398ca5fe45656c4dc877e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49715581115), run:

```sh
git worktree add --detach ../test-head e1f5a578d2866e96e0a398ca5fe45656c4dc877e
python3 experiment.py experiment.json ../test-head e1f5a578d2866e96e0a398ca5fe45656c4dc877e b1614c7587872923d01b878967f21ee69e299929da3c15f696de9230c02d8bcb head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c b1614c7587872923d01b878967f21ee69e299929da3c15f696de9230c02d8bcb base.json
```
