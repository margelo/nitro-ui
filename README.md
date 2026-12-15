# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `70cb45ab0c273cbf2b6a537df9840b5a0384c4c6`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49504005219), run:

```sh
git worktree add --detach ../test-head 70cb45ab0c273cbf2b6a537df9840b5a0384c4c6
python3 experiment.py experiment.json ../test-head 70cb45ab0c273cbf2b6a537df9840b5a0384c4c6 31d44c7e06f5db5d79cda4891373acfeb31a4ae068a12712fed49c9924e6e0ec head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 31d44c7e06f5db5d79cda4891373acfeb31a4ae068a12712fed49c9924e6e0ec base.json
```
