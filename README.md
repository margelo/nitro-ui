# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `cc1fd07d4ec459568cdb61f4aa0df8a151d08da8`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49562796934), run:

```sh
git worktree add --detach ../test-head cc1fd07d4ec459568cdb61f4aa0df8a151d08da8
python3 experiment.py experiment.json ../test-head cc1fd07d4ec459568cdb61f4aa0df8a151d08da8 fee2f22009f033dc2bf8216bafdccfb3aacb0e38b5aa4216e7bf8b6cca334d5a head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c fee2f22009f033dc2bf8216bafdccfb3aacb0e38b5aa4216e7bf8b6cca334d5a base.json
```
