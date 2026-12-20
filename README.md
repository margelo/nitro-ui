# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `fb88eae9865c4a2ac45b62cfbef54b99d38a2482`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50601750197), run:

```sh
git worktree add --detach ../test-head fb88eae9865c4a2ac45b62cfbef54b99d38a2482
python3 experiment.py experiment.json ../test-head fb88eae9865c4a2ac45b62cfbef54b99d38a2482 3862606d63e208d72a86da650dc88bd0c3c6a87889d9da2d3309c9507fd07133 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 3862606d63e208d72a86da650dc88bd0c3c6a87889d9da2d3309c9507fd07133 base.json
```
