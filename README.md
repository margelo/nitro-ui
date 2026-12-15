# Reproduce the review experiment

The reviewer ran the same files and commands against base `b57d6576f84948e75253603cbe5ef34d41b68e0b` and head `148e7e4d52fa9ef939e4b346ba69910b7207728c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49509787258), run:

```sh
git worktree add --detach ../test-head 148e7e4d52fa9ef939e4b346ba69910b7207728c
python3 experiment.py experiment.json ../test-head 148e7e4d52fa9ef939e4b346ba69910b7207728c 8b9579fe6e2a1415c0f222315fe05d02b345a154ccf25123c5e5de9a418cbaf4 head.json
git worktree add --detach ../test-base b57d6576f84948e75253603cbe5ef34d41b68e0b
python3 experiment.py experiment.json ../test-base b57d6576f84948e75253603cbe5ef34d41b68e0b 8b9579fe6e2a1415c0f222315fe05d02b345a154ccf25123c5e5de9a418cbaf4 base.json
```
