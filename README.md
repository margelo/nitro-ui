# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `57118d9e87ff0d7a18b90eaa75010fc38e62c967`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49506424622), run:

```sh
git worktree add --detach ../test-head 57118d9e87ff0d7a18b90eaa75010fc38e62c967
python3 experiment.py experiment.json ../test-head 57118d9e87ff0d7a18b90eaa75010fc38e62c967 c9a4fef49ab3708f2c69aed2caf0ae1af1c9422ac3cda5a24b54b067e2aa8cb8 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c c9a4fef49ab3708f2c69aed2caf0ae1af1c9422ac3cda5a24b54b067e2aa8cb8 base.json
```
