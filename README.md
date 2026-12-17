# Reproduce the review experiment

The reviewer ran the same files and commands against base `cbb56a92471a60a55a8d3be69b1642cb19e59001` and head `55539bd9929e2fb60fa78fd08baf2f47cc21bb23`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50070828451), run:

```sh
git worktree add --detach ../test-head 55539bd9929e2fb60fa78fd08baf2f47cc21bb23
python3 experiment.py experiment.json ../test-head 55539bd9929e2fb60fa78fd08baf2f47cc21bb23 ab86e7505eebce7aea8005bb4647bfe4336e8d7a2db99d63661894deeb30dcef head.json
git worktree add --detach ../test-base cbb56a92471a60a55a8d3be69b1642cb19e59001
python3 experiment.py experiment.json ../test-base cbb56a92471a60a55a8d3be69b1642cb19e59001 ab86e7505eebce7aea8005bb4647bfe4336e8d7a2db99d63661894deeb30dcef base.json
```
