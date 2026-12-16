# Reproduce the review experiment

The reviewer ran the same files and commands against base `6ee8395cb4bb414c6d5fa7123ffd26a4c017d35f` and head `ce2a2fb714153e684aaa9c6db422d82228d92dc0`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49835668372), run:

```sh
git worktree add --detach ../test-head ce2a2fb714153e684aaa9c6db422d82228d92dc0
python3 experiment.py experiment.json ../test-head ce2a2fb714153e684aaa9c6db422d82228d92dc0 a42cf159d5a82448350fb8e1b449bfd8b5fe6c32ebee7857c613c7d55ceb9f8e head.json
git worktree add --detach ../test-base 6ee8395cb4bb414c6d5fa7123ffd26a4c017d35f
python3 experiment.py experiment.json ../test-base 6ee8395cb4bb414c6d5fa7123ffd26a4c017d35f a42cf159d5a82448350fb8e1b449bfd8b5fe6c32ebee7857c613c7d55ceb9f8e base.json
```
