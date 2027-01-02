# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `d39e228f9c5ccca4b0a5c8993a46b552d927ce1a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/53306398484), run:

```sh
git worktree add --detach ../test-head d39e228f9c5ccca4b0a5c8993a46b552d927ce1a
python3 experiment.py experiment.json ../test-head d39e228f9c5ccca4b0a5c8993a46b552d927ce1a cffd9d1f5db9a1764dc9ed6b26c19fafba346635ccd6ef73e1b61fd6e8b5fedd head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e cffd9d1f5db9a1764dc9ed6b26c19fafba346635ccd6ef73e1b61fd6e8b5fedd base.json
```
