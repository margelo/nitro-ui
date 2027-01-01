# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `d740c7ba28bfb211e209dc0543c1157df9c2298c`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/53092918328), run:

```sh
git worktree add --detach ../test-head d740c7ba28bfb211e209dc0543c1157df9c2298c
python3 experiment.py experiment.json ../test-head d740c7ba28bfb211e209dc0543c1157df9c2298c cd6c5afd2c0bc828b0782895683cbff6127c30932604616187da5278bb65b660 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e cd6c5afd2c0bc828b0782895683cbff6127c30932604616187da5278bb65b660 base.json
```
