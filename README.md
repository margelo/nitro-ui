# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `8f1a8239729b3bd74f875a6bd4deb4f56bff6d77`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52256086082), run:

```sh
git worktree add --detach ../test-head 8f1a8239729b3bd74f875a6bd4deb4f56bff6d77
python3 experiment.py experiment.json ../test-head 8f1a8239729b3bd74f875a6bd4deb4f56bff6d77 30dfd086d44766187c2d29b439f7489ce41b60eb0edf490cbc5e030ceb1f622e head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 30dfd086d44766187c2d29b439f7489ce41b60eb0edf490cbc5e030ceb1f622e base.json
```
