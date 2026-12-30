# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `6899262098c647e9499e0ad3b74e7316000f3056`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52696412254), run:

```sh
git worktree add --detach ../test-head 6899262098c647e9499e0ad3b74e7316000f3056
python3 experiment.py experiment.json ../test-head 6899262098c647e9499e0ad3b74e7316000f3056 2bcf2a8f62d57c18460f1ff12591010f4111fbc4adfe85451557dcedcb6d7851 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 2bcf2a8f62d57c18460f1ff12591010f4111fbc4adfe85451557dcedcb6d7851 base.json
```
