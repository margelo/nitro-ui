# Reproduce the review experiment

The reviewer ran the same files and commands against base `f62aac668cd63082a7700c53eeed7658e78c6636` and head `c7823fd6db311aa6102e192b0075b552ee03963a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49872345294), run:

```sh
git worktree add --detach ../test-head c7823fd6db311aa6102e192b0075b552ee03963a
python3 experiment.py experiment.json ../test-head c7823fd6db311aa6102e192b0075b552ee03963a 547b247cf11d432b8107994c7fe3a965ba0d872e0daad0cd5854f9c35125d694 head.json
git worktree add --detach ../test-base f62aac668cd63082a7700c53eeed7658e78c6636
python3 experiment.py experiment.json ../test-base f62aac668cd63082a7700c53eeed7658e78c6636 547b247cf11d432b8107994c7fe3a965ba0d872e0daad0cd5854f9c35125d694 base.json
```
