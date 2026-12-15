# Reproduce the review experiment

The reviewer ran the same files and commands against base `43a95647c3cf99bc576b056ea0e1a3b30a5d2ff8` and head `6cce939471e0494b4b0a2aeb96fcd775cc1fe44e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49607281783), run:

```sh
git worktree add --detach ../test-head 6cce939471e0494b4b0a2aeb96fcd775cc1fe44e
python3 experiment.py experiment.json ../test-head 6cce939471e0494b4b0a2aeb96fcd775cc1fe44e 912bb11c3b769944ab66b29c746b83b2df3df383cef8a94d54329ace3fee4b0d head.json
git worktree add --detach ../test-base 43a95647c3cf99bc576b056ea0e1a3b30a5d2ff8
python3 experiment.py experiment.json ../test-base 43a95647c3cf99bc576b056ea0e1a3b30a5d2ff8 912bb11c3b769944ab66b29c746b83b2df3df383cef8a94d54329ace3fee4b0d base.json
```
