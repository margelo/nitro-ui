# Reproduce the review experiment

The reviewer ran the same files and commands against base `d9281810028dbc0bb685d52a2ac5d770e53fcb46` and head `807a8f9e5e13cfb31e8a0890796117bdc0b47c78`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/48800870581), run:

```sh
git worktree add --detach ../test-head 807a8f9e5e13cfb31e8a0890796117bdc0b47c78
python3 experiment.py experiment.json ../test-head 807a8f9e5e13cfb31e8a0890796117bdc0b47c78 e6ea2f5dccc685c356ab9c74a936ff9a753876b41c49f2b3b2f91c9eb7f5783f head.json
git worktree add --detach ../test-base d9281810028dbc0bb685d52a2ac5d770e53fcb46
python3 experiment.py experiment.json ../test-base d9281810028dbc0bb685d52a2ac5d770e53fcb46 e6ea2f5dccc685c356ab9c74a936ff9a753876b41c49f2b3b2f91c9eb7f5783f base.json
```
