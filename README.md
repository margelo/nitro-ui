# Reproduce the review experiment

The reviewer ran the same files and commands against base `ad1d823d02070a99322e697dff8ee3cacedbe539` and head `9e90f06f5e9e47266b9cabe86fde00c10266a8b4`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50070500929), run:

```sh
git worktree add --detach ../test-head 9e90f06f5e9e47266b9cabe86fde00c10266a8b4
python3 experiment.py experiment.json ../test-head 9e90f06f5e9e47266b9cabe86fde00c10266a8b4 82f255cd8f27fe106074aea87b408be31c7e2cf97431290d02f1ea6471beec23 head.json
git worktree add --detach ../test-base ad1d823d02070a99322e697dff8ee3cacedbe539
python3 experiment.py experiment.json ../test-base ad1d823d02070a99322e697dff8ee3cacedbe539 82f255cd8f27fe106074aea87b408be31c7e2cf97431290d02f1ea6471beec23 base.json
```
