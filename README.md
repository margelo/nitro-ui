# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `62b2e32340d1d3cda4b2eaeb669926116cc2bc58`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49714400517), run:

```sh
git worktree add --detach ../test-head 62b2e32340d1d3cda4b2eaeb669926116cc2bc58
python3 experiment.py experiment.json ../test-head 62b2e32340d1d3cda4b2eaeb669926116cc2bc58 2b34dcc2b729fb14fcb84f6bf79e9fd924f1d8b3d0ab3ac513f63ce8c398966f head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 2b34dcc2b729fb14fcb84f6bf79e9fd924f1d8b3d0ab3ac513f63ce8c398966f base.json
```
