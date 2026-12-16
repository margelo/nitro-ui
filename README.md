# Reproduce the review experiment

The reviewer ran the same files and commands against base `157832e98ccaed19640dc6b4eb11d071a35f07dc` and head `4389bab5ce29fedd8c43612279d4cf9fbdcc6f2b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49835319301), run:

```sh
git worktree add --detach ../test-head 4389bab5ce29fedd8c43612279d4cf9fbdcc6f2b
python3 experiment.py experiment.json ../test-head 4389bab5ce29fedd8c43612279d4cf9fbdcc6f2b bd87e21fdbd98a1f818bce9c499b0eb9075282f74e15251ded51d8ba0b771f25 head.json
git worktree add --detach ../test-base 157832e98ccaed19640dc6b4eb11d071a35f07dc
python3 experiment.py experiment.json ../test-base 157832e98ccaed19640dc6b4eb11d071a35f07dc bd87e21fdbd98a1f818bce9c499b0eb9075282f74e15251ded51d8ba0b771f25 base.json
```
