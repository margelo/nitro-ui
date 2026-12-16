# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `ea37183ec100d67ae25c2e1dc0be4dc34dda7735`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49682572617), run:

```sh
git worktree add --detach ../test-head ea37183ec100d67ae25c2e1dc0be4dc34dda7735
python3 experiment.py experiment.json ../test-head ea37183ec100d67ae25c2e1dc0be4dc34dda7735 38cee96540ae4a3ac4133ed6a4defbc226ec92bf2410a8b760ff54941c7db547 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 38cee96540ae4a3ac4133ed6a4defbc226ec92bf2410a8b760ff54941c7db547 base.json
```
