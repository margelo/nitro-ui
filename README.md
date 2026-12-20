# Reproduce the review experiment

The reviewer ran the same files and commands against base `5f7ab2b223e80ba713054648a569b82134ea9e00` and head `33240406760be3386c1fbd07b98e7929a8d6cf2f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50601383280), run:

```sh
git worktree add --detach ../test-head 33240406760be3386c1fbd07b98e7929a8d6cf2f
python3 experiment.py experiment.json ../test-head 33240406760be3386c1fbd07b98e7929a8d6cf2f 2937c0eff47d7683b01fd4329ccd6418496d921de0e4f6f68d80162669617af4 head.json
git worktree add --detach ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00
python3 experiment.py experiment.json ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00 2937c0eff47d7683b01fd4329ccd6418496d921de0e4f6f68d80162669617af4 base.json
```
