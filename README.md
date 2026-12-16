# Reproduce the review experiment

The reviewer ran the same files and commands against base `c61e2b26310529b51fae16ee8cfac65a7ac15afa` and head `0ee7b89694f938b42a3aa5bf023c96230a596084`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49921393436), run:

```sh
git worktree add --detach ../test-head 0ee7b89694f938b42a3aa5bf023c96230a596084
python3 experiment.py experiment.json ../test-head 0ee7b89694f938b42a3aa5bf023c96230a596084 3bdac84107cdde820b477285a837ec0aaa7c61ae36141099d81b9427c73626c9 head.json
git worktree add --detach ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa
python3 experiment.py experiment.json ../test-base c61e2b26310529b51fae16ee8cfac65a7ac15afa 3bdac84107cdde820b477285a837ec0aaa7c61ae36141099d81b9427c73626c9 base.json
```
