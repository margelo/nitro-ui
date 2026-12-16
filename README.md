# Reproduce the review experiment

The reviewer ran the same files and commands against base `a9beec8661c959cfef574ea42bbce2cb84807cc5` and head `ba9534af11651bad05a1570029ca6b26b435b86e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49891669103), run:

```sh
git worktree add --detach ../test-head ba9534af11651bad05a1570029ca6b26b435b86e
python3 experiment.py experiment.json ../test-head ba9534af11651bad05a1570029ca6b26b435b86e d2d2a4d8971988f939787df157e11c3e9a0f172bf92b5c55c894c2272ec1b494 head.json
git worktree add --detach ../test-base a9beec8661c959cfef574ea42bbce2cb84807cc5
python3 experiment.py experiment.json ../test-base a9beec8661c959cfef574ea42bbce2cb84807cc5 d2d2a4d8971988f939787df157e11c3e9a0f172bf92b5c55c894c2272ec1b494 base.json
```
