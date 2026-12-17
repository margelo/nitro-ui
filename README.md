# Reproduce the review experiment

The reviewer ran the same files and commands against base `5a183405fff688f3c66ed084144e17f114bea8f6` and head `1a1d3a577dbf7752b52b8d07bd9a6cd0b48ea669`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50086590510), run:

```sh
git worktree add --detach ../test-head 1a1d3a577dbf7752b52b8d07bd9a6cd0b48ea669
python3 experiment.py experiment.json ../test-head 1a1d3a577dbf7752b52b8d07bd9a6cd0b48ea669 d3bbc00e6b5182eb0e7e5a7e4501332f8f0f84da83d716934405e9414cbca076 head.json
git worktree add --detach ../test-base 5a183405fff688f3c66ed084144e17f114bea8f6
python3 experiment.py experiment.json ../test-base 5a183405fff688f3c66ed084144e17f114bea8f6 d3bbc00e6b5182eb0e7e5a7e4501332f8f0f84da83d716934405e9414cbca076 base.json
```
