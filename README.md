# Reproduce the review experiment

The reviewer ran the same files and commands against base `6c9091bddc3ac079c2ffd1696a6736f3a5b99ad2` and head `126108ba962f9e3fade6ce9fd157b4fcbf8000f1`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49603920803), run:

```sh
git worktree add --detach ../test-head 126108ba962f9e3fade6ce9fd157b4fcbf8000f1
python3 experiment.py experiment.json ../test-head 126108ba962f9e3fade6ce9fd157b4fcbf8000f1 44272ff66ef6aee90abbf4560ae02879011ccc7975cd2c9b8701f37abd2fa0e6 head.json
git worktree add --detach ../test-base 6c9091bddc3ac079c2ffd1696a6736f3a5b99ad2
python3 experiment.py experiment.json ../test-base 6c9091bddc3ac079c2ffd1696a6736f3a5b99ad2 44272ff66ef6aee90abbf4560ae02879011ccc7975cd2c9b8701f37abd2fa0e6 base.json
```
