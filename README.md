# Reproduce the review experiment

The reviewer ran the same files and commands against base `fe675dd86ce99036f375a98924fe738050bc17d1` and head `bc1cb39c8feb2fb67a7e104a20d34fb56ea27ea9`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51042609883), run:

```sh
git worktree add --detach ../test-head bc1cb39c8feb2fb67a7e104a20d34fb56ea27ea9
python3 experiment.py experiment.json ../test-head bc1cb39c8feb2fb67a7e104a20d34fb56ea27ea9 f587241236e9110221c380ca7d187f3e00c5e0c200d51c8eca12263bdbf2d96e head.json
git worktree add --detach ../test-base fe675dd86ce99036f375a98924fe738050bc17d1
python3 experiment.py experiment.json ../test-base fe675dd86ce99036f375a98924fe738050bc17d1 f587241236e9110221c380ca7d187f3e00c5e0c200d51c8eca12263bdbf2d96e base.json
```
