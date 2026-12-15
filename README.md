# Reproduce the review experiment

The reviewer ran the same files and commands against base `259b9b47bb45734cbb7268d4312ccd14388461fa` and head `fda8477eb89c47ac6db884445ffe6d80a9a5233e`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49600737913), run:

```sh
git worktree add --detach ../test-head fda8477eb89c47ac6db884445ffe6d80a9a5233e
python3 experiment.py experiment.json ../test-head fda8477eb89c47ac6db884445ffe6d80a9a5233e 01e0f9fe9a93a7082e1781bac1fef855b464fcb76357e3181d5987ebf97eb129 head.json
git worktree add --detach ../test-base 259b9b47bb45734cbb7268d4312ccd14388461fa
python3 experiment.py experiment.json ../test-base 259b9b47bb45734cbb7268d4312ccd14388461fa 01e0f9fe9a93a7082e1781bac1fef855b464fcb76357e3181d5987ebf97eb129 base.json
```
