# Reproduce the review experiment

The reviewer ran the same files and commands against base `a68c62d9030f0ab4b5534582045f0ab0f8babec2` and head `73409068f4692b7f81206693b00b62b5087754f1`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50594870171), run:

```sh
git worktree add --detach ../test-head 73409068f4692b7f81206693b00b62b5087754f1
python3 experiment.py experiment.json ../test-head 73409068f4692b7f81206693b00b62b5087754f1 b4a6614df41d11347fe43073d47e6bb03471851bdfb96bc6753331bfc9745d90 head.json
git worktree add --detach ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2
python3 experiment.py experiment.json ../test-base a68c62d9030f0ab4b5534582045f0ab0f8babec2 b4a6614df41d11347fe43073d47e6bb03471851bdfb96bc6753331bfc9745d90 base.json
```
