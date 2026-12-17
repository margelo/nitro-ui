# Reproduce the review experiment

The reviewer ran the same files and commands against base `ebbfa008745a73f1477c34553b7b569bb365adb8` and head `160f6b99992fc4685bff36d6d53946db7a9438cc`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50067550556), run:

```sh
git worktree add --detach ../test-head 160f6b99992fc4685bff36d6d53946db7a9438cc
python3 experiment.py experiment.json ../test-head 160f6b99992fc4685bff36d6d53946db7a9438cc 2b7e78ff506d16e9057cb074cedcf949b695d38aa62323b9361e2584b03c2db1 head.json
git worktree add --detach ../test-base ebbfa008745a73f1477c34553b7b569bb365adb8
python3 experiment.py experiment.json ../test-base ebbfa008745a73f1477c34553b7b569bb365adb8 2b7e78ff506d16e9057cb074cedcf949b695d38aa62323b9361e2584b03c2db1 base.json
```
