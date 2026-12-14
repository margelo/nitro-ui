# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `c844be54ae255e4b34951c71b17c13258963a494`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49334899033), run:

```sh
git worktree add --detach ../test-head c844be54ae255e4b34951c71b17c13258963a494
python3 experiment.py experiment.json ../test-head c844be54ae255e4b34951c71b17c13258963a494 24259caad3a97a9c909607ef671a59f98a39e77f9cf9a5dc31a44103e98a9b39 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 24259caad3a97a9c909607ef671a59f98a39e77f9cf9a5dc31a44103e98a9b39 base.json
```
