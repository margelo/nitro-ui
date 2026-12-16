# Reproduce the review experiment

The reviewer ran the same files and commands against base `da1a895188e0110f54c3dd950fd57e74f027318a` and head `99e631195e19ae325c52dd5c7b726e6a95cc09de`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49824779061), run:

```sh
git worktree add --detach ../test-head 99e631195e19ae325c52dd5c7b726e6a95cc09de
python3 experiment.py experiment.json ../test-head 99e631195e19ae325c52dd5c7b726e6a95cc09de 92e6e1c7dc8ae5fd6d44600af186a1f1ea23509e264188797438d10a2e861bf0 head.json
git worktree add --detach ../test-base da1a895188e0110f54c3dd950fd57e74f027318a
python3 experiment.py experiment.json ../test-base da1a895188e0110f54c3dd950fd57e74f027318a 92e6e1c7dc8ae5fd6d44600af186a1f1ea23509e264188797438d10a2e861bf0 base.json
```
