# Reproduce the review experiment

The reviewer ran the same files and commands against base `0a33965a6fb08fd6c7a892bd300e15ac1776d442` and head `89688ce90d86448e4b607a5b64d108af10c7de60`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50088961448), run:

```sh
git worktree add --detach ../test-head 89688ce90d86448e4b607a5b64d108af10c7de60
python3 experiment.py experiment.json ../test-head 89688ce90d86448e4b607a5b64d108af10c7de60 04fff69645ea9a0c66f44258366e57a0d99cffa6bd0b2da3418d560958045d48 head.json
git worktree add --detach ../test-base 0a33965a6fb08fd6c7a892bd300e15ac1776d442
python3 experiment.py experiment.json ../test-base 0a33965a6fb08fd6c7a892bd300e15ac1776d442 04fff69645ea9a0c66f44258366e57a0d99cffa6bd0b2da3418d560958045d48 base.json
```
