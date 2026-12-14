# Reproduce the review experiment

The reviewer ran the same files and commands against base `2e49c93460afb283abb88d4cec1a3ed5dad63f25` and head `0005cb71185fae3d32722c640d801f2c28fd7c85`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49345523029), run:

```sh
git worktree add --detach ../test-head 0005cb71185fae3d32722c640d801f2c28fd7c85
python3 experiment.py experiment.json ../test-head 0005cb71185fae3d32722c640d801f2c28fd7c85 e1a1f16263438937deca99c68caa3986f8e9c8da176a8073d837dc84e4c338ae head.json
git worktree add --detach ../test-base 2e49c93460afb283abb88d4cec1a3ed5dad63f25
python3 experiment.py experiment.json ../test-base 2e49c93460afb283abb88d4cec1a3ed5dad63f25 e1a1f16263438937deca99c68caa3986f8e9c8da176a8073d837dc84e4c338ae base.json
```
