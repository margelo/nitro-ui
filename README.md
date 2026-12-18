# Reproduce the review experiment

The reviewer ran the same files and commands against base `5f7ab2b223e80ba713054648a569b82134ea9e00` and head `024601c7235322b49781b31e0b0103ca12ca3c36`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50230210492), run:

```sh
git worktree add --detach ../test-head 024601c7235322b49781b31e0b0103ca12ca3c36
python3 experiment.py experiment.json ../test-head 024601c7235322b49781b31e0b0103ca12ca3c36 6185b0cf2b2d2bfa9c27d50dcaf4d1c456e1fce43aff7aa1240dd04807ec1233 head.json
git worktree add --detach ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00
python3 experiment.py experiment.json ../test-base 5f7ab2b223e80ba713054648a569b82134ea9e00 6185b0cf2b2d2bfa9c27d50dcaf4d1c456e1fce43aff7aa1240dd04807ec1233 base.json
```
