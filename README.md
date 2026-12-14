# Reproduce the review experiment

The reviewer ran the same files and commands against base `a01fcfef6f9429e8edffbe411d6c0cc4e7a9a288` and head `cc4a129f3e1991001cbb9b877268c628b2eabc0d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49346158753), run:

```sh
git worktree add --detach ../test-head cc4a129f3e1991001cbb9b877268c628b2eabc0d
python3 experiment.py experiment.json ../test-head cc4a129f3e1991001cbb9b877268c628b2eabc0d 14fcd1247fb7e0ac0be7214dd317e60ad783ed84dd06276012465cb63d16f87f head.json
git worktree add --detach ../test-base a01fcfef6f9429e8edffbe411d6c0cc4e7a9a288
python3 experiment.py experiment.json ../test-base a01fcfef6f9429e8edffbe411d6c0cc4e7a9a288 14fcd1247fb7e0ac0be7214dd317e60ad783ed84dd06276012465cb63d16f87f base.json
```
