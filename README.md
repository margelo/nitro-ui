# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `703711201556e8440c57963ca893cd6fd755ee32`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49507884727), run:

```sh
git worktree add --detach ../test-head 703711201556e8440c57963ca893cd6fd755ee32
python3 experiment.py experiment.json ../test-head 703711201556e8440c57963ca893cd6fd755ee32 faa6e83c3e9ca254efab4046e997a0a7c16cff185fb164d6a0bb4f5db421b2ce head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c faa6e83c3e9ca254efab4046e997a0a7c16cff185fb164d6a0bb4f5db421b2ce base.json
```
