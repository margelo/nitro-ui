# Reproduce the review experiment

The reviewer ran the same files and commands against base `c1e9de78c00d95154bb4b9d45a7234ad53228aef` and head `219943ff67fc5e1c2a8d45d9bb26115c31c6158b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49836642711), run:

```sh
git worktree add --detach ../test-head 219943ff67fc5e1c2a8d45d9bb26115c31c6158b
python3 experiment.py experiment.json ../test-head 219943ff67fc5e1c2a8d45d9bb26115c31c6158b b8b6241fc73a4fcc6a188c6d08e08ee8a876fdbce48eae24659030b295485614 head.json
git worktree add --detach ../test-base c1e9de78c00d95154bb4b9d45a7234ad53228aef
python3 experiment.py experiment.json ../test-base c1e9de78c00d95154bb4b9d45a7234ad53228aef b8b6241fc73a4fcc6a188c6d08e08ee8a876fdbce48eae24659030b295485614 base.json
```
