# Reproduce the review experiment

The reviewer ran the same files and commands against base `dae965360806b87e5117e9f86d3ea49acd8c81ff` and head `8bf4287574dd7741dbf4f4abd7441e714b85069f`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49839017020), run:

```sh
git worktree add --detach ../test-head 8bf4287574dd7741dbf4f4abd7441e714b85069f
python3 experiment.py experiment.json ../test-head 8bf4287574dd7741dbf4f4abd7441e714b85069f 462d4cdf91b5bab83453a8685a82b38157ea6b7afe242399df0406facd055779 head.json
git worktree add --detach ../test-base dae965360806b87e5117e9f86d3ea49acd8c81ff
python3 experiment.py experiment.json ../test-base dae965360806b87e5117e9f86d3ea49acd8c81ff 462d4cdf91b5bab83453a8685a82b38157ea6b7afe242399df0406facd055779 base.json
```
