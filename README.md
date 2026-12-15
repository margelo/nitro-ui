# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `2ebf606701aaec843a076e20b6b89d9074fffea7`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49657922151), run:

```sh
git worktree add --detach ../test-head 2ebf606701aaec843a076e20b6b89d9074fffea7
python3 experiment.py experiment.json ../test-head 2ebf606701aaec843a076e20b6b89d9074fffea7 488042369e0ad1b8ec02f34d77e6f2b57d3c15faa206bbb96e244231bcbca21c head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c 488042369e0ad1b8ec02f34d77e6f2b57d3c15faa206bbb96e244231bcbca21c base.json
```
