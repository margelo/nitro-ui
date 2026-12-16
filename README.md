# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `153b4fea1e7706951b43632d0c2839060bd75b3e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49714497824), run:

```sh
git worktree add --detach ../test-head 153b4fea1e7706951b43632d0c2839060bd75b3e
python3 experiment.py experiment.json ../test-head 153b4fea1e7706951b43632d0c2839060bd75b3e acd77e633ab3d4ef6ffc2848c93fbb0dc82547c1b36cbd4d1509055b00473ade head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c acd77e633ab3d4ef6ffc2848c93fbb0dc82547c1b36cbd4d1509055b00473ade base.json
```
