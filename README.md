# Reproduce the review experiment

The reviewer ran the same files and commands against base `c61e2b26310529b51fae16ee8cfac65a7ac15afa` and head `bc1cb39c8feb2fb67a7e104a20d34fb56ea27ea9`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50024216680), run:

```sh
git worktree add --detach ../test-head bc1cb39c8feb2fb67a7e104a20d34fb56ea27ea9
python3 experiment.py experiment.json ../test-head bc1cb39c8feb2fb67a7e104a20d34fb56ea27ea9 f383d0cb645be297bf3725980de1c7e6d5c298a8b01a4c86a3f42311e843a6c9 head.json
git worktree add --detach ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa
python3 experiment.py experiment.json ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa f383d0cb645be297bf3725980de1c7e6d5c298a8b01a4c86a3f42311e843a6c9 base.json
```
