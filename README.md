# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `b394a109923ffb986b79ee9a6e77ee32566d251b`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51193830922), run:

```sh
git worktree add --detach ../test-head b394a109923ffb986b79ee9a6e77ee32566d251b
python3 experiment.py experiment.json ../test-head b394a109923ffb986b79ee9a6e77ee32566d251b e3889a9aeb75493e9b3839a3610ee09746a72a8fc627cf3608a496a0b4a5a0b2 head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 e3889a9aeb75493e9b3839a3610ee09746a72a8fc627cf3608a496a0b4a5a0b2 base.json
```
