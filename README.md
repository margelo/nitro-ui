# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `9ddfa668746cca937e6374041557659474051211`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51491938509), run:

```sh
git worktree add --detach ../test-head 9ddfa668746cca937e6374041557659474051211
python3 experiment.py experiment.json ../test-head 9ddfa668746cca937e6374041557659474051211 35d863f9ea5bfab59ab8995e44d486d1c855c0a00ed7a9b9f4ed1f967c603677 head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 35d863f9ea5bfab59ab8995e44d486d1c855c0a00ed7a9b9f4ed1f967c603677 base.json
```
