# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `edc40665ec9352c3f93fa24b9b14d2987b400011`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49346728121), run:

```sh
git worktree add --detach ../test-head edc40665ec9352c3f93fa24b9b14d2987b400011
python3 experiment.py experiment.json ../test-head edc40665ec9352c3f93fa24b9b14d2987b400011 e54a0ee2396711c0d4ba1ddaa2a4a0d83453924a2416063e11110ea00f2a4b89 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c e54a0ee2396711c0d4ba1ddaa2a4a0d83453924a2416063e11110ea00f2a4b89 base.json
```
