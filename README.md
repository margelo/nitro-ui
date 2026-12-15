# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `38271da72d591bc21f2b47c53d111535c528298d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49498304738), run:

```sh
git worktree add --detach ../test-head 38271da72d591bc21f2b47c53d111535c528298d
python3 experiment.py experiment.json ../test-head 38271da72d591bc21f2b47c53d111535c528298d 5be4cad190fdcd277f2f784572125dde3fe644d82a1b7062c9e15d4d8b2e53e5 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 5be4cad190fdcd277f2f784572125dde3fe644d82a1b7062c9e15d4d8b2e53e5 base.json
```
