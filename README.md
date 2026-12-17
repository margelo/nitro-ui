# Reproduce the review experiment

The reviewer ran the same files and commands against base `39a1b0ff3d76e92e863f476a52caed67ee2e0eac` and head `149f808f3004e328179a1d383416433a6779a0cf`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50087990562), run:

```sh
git worktree add --detach ../test-head 149f808f3004e328179a1d383416433a6779a0cf
python3 experiment.py experiment.json ../test-head 149f808f3004e328179a1d383416433a6779a0cf f157c0c33961c7912d2ce0d3b75fce03ccb2e5fe14f51aef5bdd9051e99f4ae6 head.json
git worktree add --detach ../test-base 39a1b0ff3d76e92e863f476a52caed67ee2e0eac
python3 experiment.py experiment.json ../test-base 39a1b0ff3d76e92e863f476a52caed67ee2e0eac f157c0c33961c7912d2ce0d3b75fce03ccb2e5fe14f51aef5bdd9051e99f4ae6 base.json
```
