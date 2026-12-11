# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `74dee2e31678b5c7f3afba07df87811f5d580c6f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48789250159), run:

```sh
git worktree add --detach ../test-head 74dee2e31678b5c7f3afba07df87811f5d580c6f
python3 experiment.py experiment.json ../test-head 74dee2e31678b5c7f3afba07df87811f5d580c6f eefa5764be569e81a65fc88da992e032453d80fed5c73b01f50eeb50ec2aa6f1 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 eefa5764be569e81a65fc88da992e032453d80fed5c73b01f50eeb50ec2aa6f1 base.json
```
