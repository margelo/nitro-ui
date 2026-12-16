# Reproduce the review experiment

The reviewer ran the same files and commands against base `ec75de4e8935c1046f7a9da5fd2ac77be6fe093d` and head `0cc3ec15c7ead905f5493393ef706737588b401e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49901725908), run:

```sh
git worktree add --detach ../test-head 0cc3ec15c7ead905f5493393ef706737588b401e
python3 experiment.py experiment.json ../test-head 0cc3ec15c7ead905f5493393ef706737588b401e 754b5bafa6d60b9097c6a3445ff382f9d527084ee93960248aaf9ea183ff6157 head.json
git worktree add --detach ../test-base ec75de4e8935c1046f7a9da5fd2ac77be6fe093d
python3 experiment.py experiment.json ../test-base ec75de4e8935c1046f7a9da5fd2ac77be6fe093d 754b5bafa6d60b9097c6a3445ff382f9d527084ee93960248aaf9ea183ff6157 base.json
```
