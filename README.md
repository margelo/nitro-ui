# Reproduce the review experiment

The reviewer ran the same files and commands against base `a723c61a84ad982d0dff08878bdde6ecfc7ca106` and head `621e6402bdcc041e774dbc13ba410bb81511bb18`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50085587653), run:

```sh
git worktree add --detach ../test-head 621e6402bdcc041e774dbc13ba410bb81511bb18
python3 experiment.py experiment.json ../test-head 621e6402bdcc041e774dbc13ba410bb81511bb18 2ec5cf2f6911dee77cc3f362f38e05e6328e224d02ffae4af2a11989494da612 head.json
git worktree add --detach ../test-base a723c61a84ad982d0dff08878bdde6ecfc7ca106
python3 experiment.py experiment.json ../test-base a723c61a84ad982d0dff08878bdde6ecfc7ca106 2ec5cf2f6911dee77cc3f362f38e05e6328e224d02ffae4af2a11989494da612 base.json
```
