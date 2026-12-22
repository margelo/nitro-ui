# Reproduce the review experiment

The reviewer ran the same files and commands against base `e86490a94b53505e1885309c3f4c301a50a0fc8a` and head `ad05c35373cef8dd04768f2f7695e92aa1b872ec`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51056281470), run:

```sh
git worktree add --detach ../test-head ad05c35373cef8dd04768f2f7695e92aa1b872ec
python3 experiment.py experiment.json ../test-head ad05c35373cef8dd04768f2f7695e92aa1b872ec e180bb8dbb5d1e96c3b84bd2c36de4eca26132824630f61094d0fdcc19b4415b head.json
git worktree add --detach ../test-base e86490a94b53505e1885309c3f4c301a50a0fc8a
python3 experiment.py experiment.json ../test-base e86490a94b53505e1885309c3f4c301a50a0fc8a e180bb8dbb5d1e96c3b84bd2c36de4eca26132824630f61094d0fdcc19b4415b base.json
```
