# Reproduce the review experiment

The reviewer ran the same files and commands against base `5f7ab2b223e80ba713054648a569b82134ea9e00` and head `33240406760be3386c1fbd07b98e7929a8d6cf2f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50602858067), run:

```sh
git worktree add --detach ../test-head 33240406760be3386c1fbd07b98e7929a8d6cf2f
python3 experiment.py experiment.json ../test-head 33240406760be3386c1fbd07b98e7929a8d6cf2f 33faaf77ebddfbd14fd70dd4753b04df1efddce1bd2b49791c476bcf1abb3220 head.json
git worktree add --detach ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00
python3 experiment.py experiment.json ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00 33faaf77ebddfbd14fd70dd4753b04df1efddce1bd2b49791c476bcf1abb3220 base.json
```
