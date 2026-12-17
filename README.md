# Reproduce the review experiment

The reviewer ran the same files and commands against base `a29bf1b0954beb44a8aa9e6e92444ff97b600774` and head `287afc07cb1f1e33a65b2b60392f370cdf1f307c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50084141419), run:

```sh
git worktree add --detach ../test-head 287afc07cb1f1e33a65b2b60392f370cdf1f307c
python3 experiment.py experiment.json ../test-head 287afc07cb1f1e33a65b2b60392f370cdf1f307c 7eed785d43147352f756239ae57ebd89bb18773c0f9782768a1c148f0efd6fe9 head.json
git worktree add --detach ../test-base a29bf1b0954beb44a8aa9e6e92444ff97b600774
python3 experiment.py experiment.json ../test-base a29bf1b0954beb44a8aa9e6e92444ff97b600774 7eed785d43147352f756239ae57ebd89bb18773c0f9782768a1c148f0efd6fe9 base.json
```
