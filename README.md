# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `d1e9f1fb037ae714b281f5fc97f63584f60f6310`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49664851188), run:

```sh
git worktree add --detach ../test-head d1e9f1fb037ae714b281f5fc97f63584f60f6310
python3 experiment.py experiment.json ../test-head d1e9f1fb037ae714b281f5fc97f63584f60f6310 cbd432d5cc1b202c2767f304a421e15255b75e3d1158a6c11c0db31d68b163ed head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c cbd432d5cc1b202c2767f304a421e15255b75e3d1158a6c11c0db31d68b163ed base.json
```
