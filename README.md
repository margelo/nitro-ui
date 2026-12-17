# Reproduce the review experiment

The reviewer ran the same files and commands against base `e876bb319c5e188bf17ecc0e428aba7bf2121603` and head `160ede433ce071ee1195bcade34dd1a65d0e545a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49964608711), run:

```sh
git worktree add --detach ../test-head 160ede433ce071ee1195bcade34dd1a65d0e545a
python3 experiment.py experiment.json ../test-head 160ede433ce071ee1195bcade34dd1a65d0e545a ec904d368210591f8d7d4a33ad0fe363fbdee1a531241bb0b44dcad8ad49d993 head.json
git worktree add --detach ../test-base e876bb319c5e188bf17ecc0e428aba7bf2121603
python3 experiment.py experiment.json ../test-base e876bb319c5e188bf17ecc0e428aba7bf2121603 ec904d368210591f8d7d4a33ad0fe363fbdee1a531241bb0b44dcad8ad49d993 base.json
```
