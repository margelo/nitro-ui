# Reproduce the review experiment

The reviewer ran the same files and commands against base `2a2780d10876c08840cfa35b6baa9c85870502c2` and head `160ede433ce071ee1195bcade34dd1a65d0e545a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49901030654), run:

```sh
git worktree add --detach ../test-head 160ede433ce071ee1195bcade34dd1a65d0e545a
python3 experiment.py experiment.json ../test-head 160ede433ce071ee1195bcade34dd1a65d0e545a 4d4d531dccd7651620c47178412b1fa83a383f18b1b691c0731f52a3936454b3 head.json
git worktree add --detach ../test-base 2a2780d10876c08840cfa35b6baa9c85870502c2
python3 experiment.py experiment.json ../test-base 2a2780d10876c08840cfa35b6baa9c85870502c2 4d4d531dccd7651620c47178412b1fa83a383f18b1b691c0731f52a3936454b3 base.json
```
