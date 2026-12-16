# Reproduce the review experiment

The reviewer ran the same files and commands against base `bfbbfe132ca7b136ab198fcf2935df97de4ee1e5` and head `8cc9be5fe7d45a124a0643489578c63e0adc7efa`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49609508458), run:

```sh
git worktree add --detach ../test-head 8cc9be5fe7d45a124a0643489578c63e0adc7efa
python3 experiment.py experiment.json ../test-head 8cc9be5fe7d45a124a0643489578c63e0adc7efa 7f3f92b889fad17a7a842c2028f0cc07a3fef56820a578c7adf8d9858e19b68e head.json
git worktree add --detach ../test-base bfbbfe132ca7b136ab198fcf2935df97de4ee1e5
python3 experiment.py experiment.json ../test-base bfbbfe132ca7b136ab198fcf2935df97de4ee1e5 7f3f92b889fad17a7a842c2028f0cc07a3fef56820a578c7adf8d9858e19b68e base.json
```
