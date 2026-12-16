# Reproduce the review experiment

The reviewer ran the same files and commands against base `da1a895188e0110f54c3dd950fd57e74f027318a` and head `99e631195e19ae325c52dd5c7b726e6a95cc09de`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49823729437), run:

```sh
git worktree add --detach ../test-head 99e631195e19ae325c52dd5c7b726e6a95cc09de
python3 experiment.py experiment.json ../test-head 99e631195e19ae325c52dd5c7b726e6a95cc09de 32d0e70f388f03e49ced5a124e03659a8045f6c4160260e7fb9e46b6a690a6a6 head.json
git worktree add --detach ../test-base da1a895188e0110f54c3dd950fd57e74f027318a
python3 experiment.py experiment.json ../test-base da1a895188e0110f54c3dd950fd57e74f027318a 32d0e70f388f03e49ced5a124e03659a8045f6c4160260e7fb9e46b6a690a6a6 base.json
```
