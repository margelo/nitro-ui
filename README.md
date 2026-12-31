# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `c3036971af1cc73fec278d0770ab8140a09ab14f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/53022758450), run:

```sh
git worktree add --detach ../test-head c3036971af1cc73fec278d0770ab8140a09ab14f
python3 experiment.py experiment.json ../test-head c3036971af1cc73fec278d0770ab8140a09ab14f 2b5514578509c5e1c7d13a7cff688a28645354d99403d5e27db18b7204a5557b head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 2b5514578509c5e1c7d13a7cff688a28645354d99403d5e27db18b7204a5557b base.json
```
