# Reproduce the review experiment

The reviewer ran the same files and commands against base `78b3fe0f85f57f89df5e919083e0281788921eab` and head `f4f84bf415dad38afe8b0621b073e0b18dd1a965`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50123783251), run:

```sh
git worktree add --detach ../test-head f4f84bf415dad38afe8b0621b073e0b18dd1a965
python3 experiment.py experiment.json ../test-head f4f84bf415dad38afe8b0621b073e0b18dd1a965 89d884609efbfcafe636d72f088ea25f0c81cbb286e4a45dc04b6747561d1044 head.json
git worktree add --detach ../test-base 78b3fe0f85f57f89df5e919083e0281788921eab
python3 experiment.py experiment.json ../test-base 78b3fe0f85f57f89df5e919083e0281788921eab 89d884609efbfcafe636d72f088ea25f0c81cbb286e4a45dc04b6747561d1044 base.json
```
