# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `8f1a8239729b3bd74f875a6bd4deb4f56bff6d77`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52254290709), run:

```sh
git worktree add --detach ../test-head 8f1a8239729b3bd74f875a6bd4deb4f56bff6d77
python3 experiment.py experiment.json ../test-head 8f1a8239729b3bd74f875a6bd4deb4f56bff6d77 158b26895838549f7ef247a282aba7f4a0cfb4a4ea70b35a29e2b895a6741ced head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 158b26895838549f7ef247a282aba7f4a0cfb4a4ea70b35a29e2b895a6741ced base.json
```
