# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `d740c7ba28bfb211e209dc0543c1157df9c2298c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/53092424096), run:

```sh
git worktree add --detach ../test-head d740c7ba28bfb211e209dc0543c1157df9c2298c
python3 experiment.py experiment.json ../test-head d740c7ba28bfb211e209dc0543c1157df9c2298c dc42045670202dcb5a3a9391fc195d8eefacfac6cbea6e8a97c951ecaed685ba head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e dc42045670202dcb5a3a9391fc195d8eefacfac6cbea6e8a97c951ecaed685ba base.json
```
