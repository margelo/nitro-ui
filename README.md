# Reproduce the review experiment

The reviewer ran the same files and commands against base `069a53a5bb62a13b3ad681419e7ad5a87550131a` and head `13d641d08eea18823c6a9ee9be56e72f17185b01`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48928065334), run:

```sh
git worktree add --detach ../test-head 13d641d08eea18823c6a9ee9be56e72f17185b01
python3 experiment.py experiment.json ../test-head 13d641d08eea18823c6a9ee9be56e72f17185b01 3c7d051841ce3df5ecda727c4aadd28c9475d55b7a86801e86b014faa4f2266e head.json
git worktree add --detach ../test-base 069a53a5bb62a13b3ad681419e7ad5a87550131a
python3 experiment.py experiment.json ../test-base 069a53a5bb62a13b3ad681419e7ad5a87550131a 3c7d051841ce3df5ecda727c4aadd28c9475d55b7a86801e86b014faa4f2266e base.json
```
