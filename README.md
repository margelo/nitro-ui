# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `08f4a15a363f0195d51a8f9af2489977ec391fff`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48824813001), run:

```sh
git worktree add --detach ../test-head 08f4a15a363f0195d51a8f9af2489977ec391fff
python3 experiment.py experiment.json ../test-head 08f4a15a363f0195d51a8f9af2489977ec391fff 30d012df1bfbc5fd90b7b7f79d43a04420ef43aa46effd187aec69d6efb279b2 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 30d012df1bfbc5fd90b7b7f79d43a04420ef43aa46effd187aec69d6efb279b2 base.json
```
