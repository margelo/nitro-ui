# Reproduce the review experiment

The reviewer ran the same files and commands against base `a561decd55feae682502417cd6ff25534abd1bfe` and head `8f8895ce33145fdc5337c4c3c757e2c3381b0d3e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49347828639), run:

```sh
git worktree add --detach ../test-head 8f8895ce33145fdc5337c4c3c757e2c3381b0d3e
python3 experiment.py experiment.json ../test-head 8f8895ce33145fdc5337c4c3c757e2c3381b0d3e e81b6173a1c048e385a4aff1b297db7c1ae55da01ee426a45784fe858d30e6ff head.json
git worktree add --detach ../test-base a561decd55feae682502417cd6ff25534abd1bfe
python3 experiment.py experiment.json ../test-base a561decd55feae682502417cd6ff25534abd1bfe e81b6173a1c048e385a4aff1b297db7c1ae55da01ee426a45784fe858d30e6ff base.json
```
