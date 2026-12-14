# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `a561decd55feae682502417cd6ff25534abd1bfe`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49355528145), run:

```sh
git worktree add --detach ../test-head a561decd55feae682502417cd6ff25534abd1bfe
python3 experiment.py experiment.json ../test-head a561decd55feae682502417cd6ff25534abd1bfe a083ca90c7839284e2e74bf135275bf1c5ae92deadfca20e3756b89ba2865311 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c a083ca90c7839284e2e74bf135275bf1c5ae92deadfca20e3756b89ba2865311 base.json
```
