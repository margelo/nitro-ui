# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `70cb45ab0c273cbf2b6a537df9840b5a0384c4c6`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49504970632), run:

```sh
git worktree add --detach ../test-head 70cb45ab0c273cbf2b6a537df9840b5a0384c4c6
python3 experiment.py experiment.json ../test-head 70cb45ab0c273cbf2b6a537df9840b5a0384c4c6 8b784ac0dc019080ff8b100f6db01eba1062db8e13ac4807714a45f2111a10e3 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 8b784ac0dc019080ff8b100f6db01eba1062db8e13ac4807714a45f2111a10e3 base.json
```
