# Reproduce the review experiment

The reviewer ran the same files and commands against base `07bfa0f45b140584b296957bbb352336823d2b5a` and head `66c0085684a36c883aef2072b9a549052a0c9086`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49453263030), run:

```sh
git worktree add --detach ../test-head 66c0085684a36c883aef2072b9a549052a0c9086
python3 experiment.py experiment.json ../test-head 66c0085684a36c883aef2072b9a549052a0c9086 db65d1f182563479402ef53a3dbc412d6551f74a0e40d619aa2b68e3b03828e2 head.json
git worktree add --detach ../test-base 07bfa0f45b140584b296957bbb352336823d2b5a
python3 experiment.py experiment.json ../test-base 07bfa0f45b140584b296957bbb352336823d2b5a db65d1f182563479402ef53a3dbc412d6551f74a0e40d619aa2b68e3b03828e2 base.json
```
