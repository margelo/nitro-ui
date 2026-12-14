# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `338b11afbf11fd13b76b649efc91464ab6b20477`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49410893642), run:

```sh
git worktree add --detach ../test-head 338b11afbf11fd13b76b649efc91464ab6b20477
python3 experiment.py experiment.json ../test-head 338b11afbf11fd13b76b649efc91464ab6b20477 2a1bf3c113b024b51a4f2efa8a7c285d5981b5a46bca0ff7ab0332370b3c9c0e head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 2a1bf3c113b024b51a4f2efa8a7c285d5981b5a46bca0ff7ab0332370b3c9c0e base.json
```
