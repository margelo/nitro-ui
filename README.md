# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `54a445a8053a782f2d594472dcbad8a33f95ce5e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49299960836), run:

```sh
git worktree add --detach ../test-head 54a445a8053a782f2d594472dcbad8a33f95ce5e
python3 experiment.py experiment.json ../test-head 54a445a8053a782f2d594472dcbad8a33f95ce5e 004cc17bd3922e421950ebf9e56123b462c894651c57488c5eeab3724d482cfc head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 004cc17bd3922e421950ebf9e56123b462c894651c57488c5eeab3724d482cfc base.json
```
