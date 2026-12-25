# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `8b726f6b9ffb840b797a6e74c6c9f453a8710b69`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51759761002), run:

```sh
git worktree add --detach ../test-head 8b726f6b9ffb840b797a6e74c6c9f453a8710b69
python3 experiment.py experiment.json ../test-head 8b726f6b9ffb840b797a6e74c6c9f453a8710b69 484fd819b68510782cb156f86c2922e02e9096750bacdad5bbdd1eba9a115f6b head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 484fd819b68510782cb156f86c2922e02e9096750bacdad5bbdd1eba9a115f6b base.json
```
