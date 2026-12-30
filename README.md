# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `6899262098c647e9499e0ad3b74e7316000f3056`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52696035939), run:

```sh
git worktree add --detach ../test-head 6899262098c647e9499e0ad3b74e7316000f3056
python3 experiment.py experiment.json ../test-head 6899262098c647e9499e0ad3b74e7316000f3056 fa6eaa5a18ccb6c320f0192d33cbbecee8de2ecccbb7d228976cf67e3a823cdf head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e fa6eaa5a18ccb6c320f0192d33cbbecee8de2ecccbb7d228976cf67e3a823cdf base.json
```
