# Reproduce the review experiment

The reviewer ran the same files and commands against base `b57d6576f84948e75253603cbe5ef34d41b68e0b` and head `7c8b905b19fb81b7fd97d0be2c15113b47fa8d81`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49898561088), run:

```sh
git worktree add --detach ../test-head 7c8b905b19fb81b7fd97d0be2c15113b47fa8d81
python3 experiment.py experiment.json ../test-head 7c8b905b19fb81b7fd97d0be2c15113b47fa8d81 1ef69ba8cd38c30dca163961de0bf678823999ab0286ae09c7c3ff36b835ac53 head.json
git worktree add --detach ../test-base b57d6576f84948e75253603cbe5ef34d41b68e0b
python3 experiment.py experiment.json ../test-base b57d6576f84948e75253603cbe5ef34d41b68e0b 1ef69ba8cd38c30dca163961de0bf678823999ab0286ae09c7c3ff36b835ac53 base.json
```
