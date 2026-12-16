# Reproduce the review experiment

The reviewer ran the same files and commands against base `2a2780d10876c08840cfa35b6baa9c85870502c2` and head `160ede433ce071ee1195bcade34dd1a65d0e545a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49909776339), run:

```sh
git worktree add --detach ../test-head 160ede433ce071ee1195bcade34dd1a65d0e545a
python3 experiment.py experiment.json ../test-head 160ede433ce071ee1195bcade34dd1a65d0e545a 6bfd5f49bd748d3164f49db3f6afbef3642aaa16fe683d306ec05be42895bdbf head.json
git worktree add --detach ../test-base 2a2780d10876c08840cfa35b6baa9c85870502c2
python3 experiment.py experiment.json ../test-base 2a2780d10876c08840cfa35b6baa9c85870502c2 6bfd5f49bd748d3164f49db3f6afbef3642aaa16fe683d306ec05be42895bdbf base.json
```
