# Reproduce the review experiment

The reviewer ran the same files and commands against base `da1a895188e0110f54c3dd950fd57e74f027318a` and head `a403a1aa1c2f37c1e148517227907b757d65161d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49918804359), run:

```sh
git worktree add --detach ../test-head a403a1aa1c2f37c1e148517227907b757d65161d
python3 experiment.py experiment.json ../test-head a403a1aa1c2f37c1e148517227907b757d65161d c25d2d04e3aaacb55ed32d5508557b8621fbbc822f28b3637d4867c09673b363 head.json
git worktree add --detach ../test-base da1a895188e0110f54c3dd950fd57e74f027318a
python3 experiment.py experiment.json ../test-base da1a895188e0110f54c3dd950fd57e74f027318a c25d2d04e3aaacb55ed32d5508557b8621fbbc822f28b3637d4867c09673b363 base.json
```
