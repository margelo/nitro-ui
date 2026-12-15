# Reproduce the review experiment

The reviewer ran the same files and commands against base `9107c2c750bd872391f9e963f0d18409ec44a193` and head `2932a7aa0b4034675957967c1242b300c7aa80a3`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49609590260), run:

```sh
git worktree add --detach ../test-head 2932a7aa0b4034675957967c1242b300c7aa80a3
python3 experiment.py experiment.json ../test-head 2932a7aa0b4034675957967c1242b300c7aa80a3 14995eeba1cfd6f7e127ebdb6c06dc9fc8550a626311ec21943320c98ae62e64 head.json
git worktree add --detach ../test-base 9107c2c750bd872391f9e963f0d18409ec44a193
python3 experiment.py experiment.json ../test-base 9107c2c750bd872391f9e963f0d18409ec44a193 14995eeba1cfd6f7e127ebdb6c06dc9fc8550a626311ec21943320c98ae62e64 base.json
```
