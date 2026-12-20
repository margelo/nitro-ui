# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `b7702fd88b5d366279bb5a9622bee34fe690c5ce`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50596561738), run:

```sh
git worktree add --detach ../test-head b7702fd88b5d366279bb5a9622bee34fe690c5ce
python3 experiment.py experiment.json ../test-head b7702fd88b5d366279bb5a9622bee34fe690c5ce 9ceadb1cd2038671dfc953cfc85216a275add10623af0cdf0953927a807f1b6b head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 9ceadb1cd2038671dfc953cfc85216a275add10623af0cdf0953927a807f1b6b base.json
```
