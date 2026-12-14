# Reproduce the review experiment

The reviewer ran the same files and commands against base `e9c5952b4f85be52e07604900c5ab574521cc2ec` and head `0f52e52aaba72f040d8bdc76c9209664049bfc6f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49356914155), run:

```sh
git worktree add --detach ../test-head 0f52e52aaba72f040d8bdc76c9209664049bfc6f
python3 experiment.py experiment.json ../test-head 0f52e52aaba72f040d8bdc76c9209664049bfc6f a18ef52ad8fe8d32537e5bbd57bc24808280c637e9bf7b50eb7a797053edd2b0 head.json
git worktree add --detach ../test-base e9c5952b4f85be52e07604900c5ab574521cc2ec
python3 experiment.py experiment.json ../test-base e9c5952b4f85be52e07604900c5ab574521cc2ec a18ef52ad8fe8d32537e5bbd57bc24808280c637e9bf7b50eb7a797053edd2b0 base.json
```
