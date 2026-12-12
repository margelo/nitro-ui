# Reproduce the review experiment

The reviewer ran the same files and commands against base `993c0241c31a2f644f5262925610ffcc973fea58` and head `fcbe96c3fa7ab480b13390bb58c3de665fcdc834`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48926826584), run:

```sh
git worktree add --detach ../test-head fcbe96c3fa7ab480b13390bb58c3de665fcdc834
python3 experiment.py experiment.json ../test-head fcbe96c3fa7ab480b13390bb58c3de665fcdc834 1034d9dc9d627395cb4d133e6d7a89d8b4cdf45f9b062e9913a485b821440583 head.json
git worktree add --detach ../test-base 993c0241c31a2f644f5262925610ffcc973fea58
python3 experiment.py experiment.json ../test-base 993c0241c31a2f644f5262925610ffcc973fea58 1034d9dc9d627395cb4d133e6d7a89d8b4cdf45f9b062e9913a485b821440583 base.json
```
