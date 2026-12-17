# Reproduce the review experiment

The reviewer ran the same files and commands against base `e876bb319c5e188bf17ecc0e428aba7bf2121603` and head `160ede433ce071ee1195bcade34dd1a65d0e545a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49965247964), run:

```sh
git worktree add --detach ../test-head 160ede433ce071ee1195bcade34dd1a65d0e545a
python3 experiment.py experiment.json ../test-head 160ede433ce071ee1195bcade34dd1a65d0e545a 9eb2176c4669a47d42f9540924fcf5ba7548fca6d105986b8c3e5c4112210a7c head.json
git worktree add --detach ../test-base e876bb319c5e188bf17ecc0e428aba7bf2121603
python3 experiment.py experiment.json ../test-base e876bb319c5e188bf17ecc0e428aba7bf2121603 9eb2176c4669a47d42f9540924fcf5ba7548fca6d105986b8c3e5c4112210a7c base.json
```
