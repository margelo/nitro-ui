# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `cc1fd07d4ec459568cdb61f4aa0df8a151d08da8`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49563344133), run:

```sh
git worktree add --detach ../test-head cc1fd07d4ec459568cdb61f4aa0df8a151d08da8
python3 experiment.py experiment.json ../test-head cc1fd07d4ec459568cdb61f4aa0df8a151d08da8 37f9693096888e3780fd1e9a93bcece84c48c92bc85e46be8a4c567e33cde554 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 37f9693096888e3780fd1e9a93bcece84c48c92bc85e46be8a4c567e33cde554 base.json
```
