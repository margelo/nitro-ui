# Reproduce the review experiment

The reviewer ran the same files and commands against base `5025af0066766528bcf6517de8c365423732bba3` and head `d9281810028dbc0bb685d52a2ac5d770e53fcb46`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48799553456), run:

```sh
git worktree add --detach ../test-head d9281810028dbc0bb685d52a2ac5d770e53fcb46
python3 experiment.py experiment.json ../test-head d9281810028dbc0bb685d52a2ac5d770e53fcb46 95ee65ec729b67d2a53931fbd51c1f39f00312c64328b987bf97cc6704ccc53d head.json
git worktree add --detach ../test-base 5025af0066766528bcf6517de8c365423732bba3
python3 experiment.py experiment.json ../test-base 5025af0066766528bcf6517de8c365423732bba3 95ee65ec729b67d2a53931fbd51c1f39f00312c64328b987bf97cc6704ccc53d base.json
```
