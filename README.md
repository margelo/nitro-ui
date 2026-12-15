# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `ae7a1c20aa5955bcd318883e3400045c8c11736f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49349608235), run:

```sh
git worktree add --detach ../test-head ae7a1c20aa5955bcd318883e3400045c8c11736f
python3 experiment.py experiment.json ../test-head ae7a1c20aa5955bcd318883e3400045c8c11736f f6b7bbe18c801660acf1f382badee4c146b1e4a95b61db29b6cf91381114ae85 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c f6b7bbe18c801660acf1f382badee4c146b1e4a95b61db29b6cf91381114ae85 base.json
```
