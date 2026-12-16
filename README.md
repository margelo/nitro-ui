# Reproduce the review experiment

The reviewer ran the same files and commands against base `ec8a67c7c8b3719448effcb13cafe65ee0f18703` and head `c49e62f7a698bfd57dc62ad3057c0280f9b5fe30`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49838049400), run:

```sh
git worktree add --detach ../test-head c49e62f7a698bfd57dc62ad3057c0280f9b5fe30
python3 experiment.py experiment.json ../test-head c49e62f7a698bfd57dc62ad3057c0280f9b5fe30 2541e77650437b6b117639bd532144dfe7421d18ec4ed71a635f3ffed6fa4b37 head.json
git worktree add --detach ../test-base ec8a67c7c8b3719448effcb13cafe65ee0f18703
python3 experiment.py experiment.json ../test-base ec8a67c7c8b3719448effcb13cafe65ee0f18703 2541e77650437b6b117639bd532144dfe7421d18ec4ed71a635f3ffed6fa4b37 base.json
```
