# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `640062e83a5b0e7eda3341dc2f89bfec97517147`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49504128564), run:

```sh
git worktree add --detach ../test-head 640062e83a5b0e7eda3341dc2f89bfec97517147
python3 experiment.py experiment.json ../test-head 640062e83a5b0e7eda3341dc2f89bfec97517147 16f42c231e01285a0a91752359a56846cdaad4338a1bb5b7653f75ba9e544394 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 16f42c231e01285a0a91752359a56846cdaad4338a1bb5b7653f75ba9e544394 base.json
```
