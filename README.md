# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `8b726f6b9ffb840b797a6e74c6c9f453a8710b69`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51760647186), run:

```sh
git worktree add --detach ../test-head 8b726f6b9ffb840b797a6e74c6c9f453a8710b69
python3 experiment.py experiment.json ../test-head 8b726f6b9ffb840b797a6e74c6c9f453a8710b69 2ca9806cac878f8dd686b2430218933fc5587a63fb3cd8575032a6cf3a608b82 head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 2ca9806cac878f8dd686b2430218933fc5587a63fb3cd8575032a6cf3a608b82 base.json
```
