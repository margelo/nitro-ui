# Reproduce the review experiment

The reviewer ran the same files and commands against base `ca6a44ba29e74244fe7563f998613d38e93ede13` and head `62eab0a959ed64b4cf6e25e7e5d6a34be5a6c2bb`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50783929541), run:

```sh
git worktree add --detach ../test-head 62eab0a959ed64b4cf6e25e7e5d6a34be5a6c2bb
python3 experiment.py experiment.json ../test-head 62eab0a959ed64b4cf6e25e7e5d6a34be5a6c2bb 1578d61f1c6c169a54af6879a382bf122e8ce26da08e05f09be02b25cc17b9fa head.json
git worktree add --detach ../test-base ca6a44ba29e74244fe7563f998613d38e93ede13
python3 experiment.py experiment.json ../test-base ca6a44ba29e74244fe7563f998613d38e93ede13 1578d61f1c6c169a54af6879a382bf122e8ce26da08e05f09be02b25cc17b9fa base.json
```
