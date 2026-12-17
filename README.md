# Reproduce the review experiment

The reviewer ran the same files and commands against base `f6815ebe533f4982d9d722b261f0cdba4587b4f3` and head `9ca432ab8614676a85a62d8689f9c8f3020a1c1a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50085702129), run:

```sh
git worktree add --detach ../test-head 9ca432ab8614676a85a62d8689f9c8f3020a1c1a
python3 experiment.py experiment.json ../test-head 9ca432ab8614676a85a62d8689f9c8f3020a1c1a 8af5cfe14808cd511081567de6cd6ccd92a80d6b2472f1cfaeaa56175f0f38f8 head.json
git worktree add --detach ../test-base f6815ebe533f4982d9d722b261f0cdba4587b4f3
python3 experiment.py experiment.json ../test-base f6815ebe533f4982d9d722b261f0cdba4587b4f3 8af5cfe14808cd511081567de6cd6ccd92a80d6b2472f1cfaeaa56175f0f38f8 base.json
```
