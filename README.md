# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `ea37183ec100d67ae25c2e1dc0be4dc34dda7735`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49682096574), run:

```sh
git worktree add --detach ../test-head ea37183ec100d67ae25c2e1dc0be4dc34dda7735
python3 experiment.py experiment.json ../test-head ea37183ec100d67ae25c2e1dc0be4dc34dda7735 f13a63010d8fe437a0a431899e19cf2636524b2faa6e0180a040bc47cc2a88a4 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c f13a63010d8fe437a0a431899e19cf2636524b2faa6e0180a040bc47cc2a88a4 base.json
```
