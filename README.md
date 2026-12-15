# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `2f154e1a90db696cf66fcf7b884fccd61ce455d0`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49592253472), run:

```sh
git worktree add --detach ../test-head 2f154e1a90db696cf66fcf7b884fccd61ce455d0
python3 experiment.py experiment.json ../test-head 2f154e1a90db696cf66fcf7b884fccd61ce455d0 bd76cdfbe5acc124426340222bf895c385ed2159048ab9801732de81df4e8d8c head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c bd76cdfbe5acc124426340222bf895c385ed2159048ab9801732de81df4e8d8c base.json
```
