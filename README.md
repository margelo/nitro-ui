# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `8f1a8239729b3bd74f875a6bd4deb4f56bff6d77`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52255214053), run:

```sh
git worktree add --detach ../test-head 8f1a8239729b3bd74f875a6bd4deb4f56bff6d77
python3 experiment.py experiment.json ../test-head 8f1a8239729b3bd74f875a6bd4deb4f56bff6d77 513a6cb0518610a2e8a57349eba1e180b6188a56fa4a5645789c56a4c05cbc98 head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 513a6cb0518610a2e8a57349eba1e180b6188a56fa4a5645789c56a4c05cbc98 base.json
```
