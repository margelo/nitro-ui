# Reproduce the review experiment

The reviewer ran the same files and commands against base `5c392d7c181a1e983cc2a1cad3bd35ea5a23e0a2` and head `6e5e0044d574ffc00305cab82bcaa137d3be980a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49875649607), run:

```sh
git worktree add --detach ../test-head 6e5e0044d574ffc00305cab82bcaa137d3be980a
python3 experiment.py experiment.json ../test-head 6e5e0044d574ffc00305cab82bcaa137d3be980a e5f05c80817ebc696eabde382e0a5d002b14564fbb64cd438a47da7a27259623 head.json
git worktree add --detach ../test-base 5c392d7c181a1e983cc2a1cad3bd35ea5a23e0a2
python3 experiment.py experiment.json ../test-base 5c392d7c181a1e983cc2a1cad3bd35ea5a23e0a2 e5f05c80817ebc696eabde382e0a5d002b14564fbb64cd438a47da7a27259623 base.json
```
