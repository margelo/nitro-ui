# Reproduce the review experiment

The reviewer ran the same files and commands against base `5c392d7c181a1e983cc2a1cad3bd35ea5a23e0a2` and head `6e5e0044d574ffc00305cab82bcaa137d3be980a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49855260313), run:

```sh
git worktree add --detach ../test-head 6e5e0044d574ffc00305cab82bcaa137d3be980a
python3 experiment.py experiment.json ../test-head 6e5e0044d574ffc00305cab82bcaa137d3be980a a9ccbede010017076778c400453162e9b7cb38542345e09ad7f1df2bb74cdf9a head.json
git worktree add --detach ../test-base 5c392d7c181a1e983cc2a1cad3bd35ea5a23e0a2
python3 experiment.py experiment.json ../test-base 5c392d7c181a1e983cc2a1cad3bd35ea5a23e0a2 a9ccbede010017076778c400453162e9b7cb38542345e09ad7f1df2bb74cdf9a base.json
```
