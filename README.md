# Reproduce the review experiment

The reviewer ran the same files and commands against base `3cb76308541e0ff621db7cb95c15f9bd9ba5d631` and head `0f58e477d1010117775605acda7a388d18891aa1`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51936354052), run:

```sh
git worktree add --detach ../test-head 0f58e477d1010117775605acda7a388d18891aa1
python3 experiment.py experiment.json ../test-head 0f58e477d1010117775605acda7a388d18891aa1 e536c6f7b26d1d5d8bf532d528653300b1ef2112b7ad1c1d5b7c8971b997b079 head.json
git worktree add --detach ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631
python3 experiment.py experiment.json ../test-base 3cb76308541e0ff621db7cb95c15f9bd9ba5d631 e536c6f7b26d1d5d8bf532d528653300b1ef2112b7ad1c1d5b7c8971b997b079 base.json
```
