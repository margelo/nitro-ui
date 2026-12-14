# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `edc40665ec9352c3f93fa24b9b14d2987b400011`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49309867817), run:

```sh
git worktree add --detach ../test-head edc40665ec9352c3f93fa24b9b14d2987b400011
python3 experiment.py experiment.json ../test-head edc40665ec9352c3f93fa24b9b14d2987b400011 ab6e9f1a9e8e6a42b6255ed7eeb7ffd758cc6a1f96d4046e84d5fd90b803889d head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c ab6e9f1a9e8e6a42b6255ed7eeb7ffd758cc6a1f96d4046e84d5fd90b803889d base.json
```
