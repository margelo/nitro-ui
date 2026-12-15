# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `b9876ecb24c4c4174df278fd48779dcc52bb341a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49459393177), run:

```sh
git worktree add --detach ../test-head b9876ecb24c4c4174df278fd48779dcc52bb341a
python3 experiment.py experiment.json ../test-head b9876ecb24c4c4174df278fd48779dcc52bb341a ce96dd91d1e39e4fe44eff513f171045d23a761d99caa39b806dd23bd59f2f5a head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c ce96dd91d1e39e4fe44eff513f171045d23a761d99caa39b806dd23bd59f2f5a base.json
```
