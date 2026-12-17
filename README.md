# Reproduce the review experiment

The reviewer ran the same files and commands against base `6618e138336b05031e3805dc40ba9c6d6840415a` and head `4c2f19c6b7a83d0143d78f40d9a271cbb4cc856b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50097755959), run:

```sh
git worktree add --detach ../test-head 4c2f19c6b7a83d0143d78f40d9a271cbb4cc856b
python3 experiment.py experiment.json ../test-head 4c2f19c6b7a83d0143d78f40d9a271cbb4cc856b 78f1806410cc2500e30d6fa2d24654b9cf435fb1bd3cf6519ffae069f68a5174 head.json
git worktree add --detach ../test-base 6618e138336b05031e3805dc40ba9c6d6840415a
python3 experiment.py experiment.json ../test-base 6618e138336b05031e3805dc40ba9c6d6840415a 78f1806410cc2500e30d6fa2d24654b9cf435fb1bd3cf6519ffae069f68a5174 base.json
```
