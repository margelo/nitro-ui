# Reproduce the review experiment

The reviewer ran the same files and commands against base `820114aaceddfc5f48ab3270e2ceb1ba471cafbc` and head `b15f18d0344a03f225e51ffe10bfb87e7afe5d0d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49459164594), run:

```sh
git worktree add --detach ../test-head b15f18d0344a03f225e51ffe10bfb87e7afe5d0d
python3 experiment.py experiment.json ../test-head b15f18d0344a03f225e51ffe10bfb87e7afe5d0d 82bddc929338e73e05627f73f50760d611758afe9f66f6f71567952e7485d0f9 head.json
git worktree add --detach ../test-base 820114aaceddfc5f48ab3270e2ceb1ba471cafbc
python3 experiment.py experiment.json ../test-base 820114aaceddfc5f48ab3270e2ceb1ba471cafbc 82bddc929338e73e05627f73f50760d611758afe9f66f6f71567952e7485d0f9 base.json
```
