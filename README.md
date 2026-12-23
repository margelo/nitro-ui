# Reproduce the review experiment

The reviewer ran the same files and commands against base `0d38db59a52984f8457a50ae11d25ec4778db632` and head `c2a16accf5ec649f773b2aa4eb24a57dbcc18b12`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51318658616), run:

```sh
git worktree add --detach ../test-head c2a16accf5ec649f773b2aa4eb24a57dbcc18b12
python3 experiment.py experiment.json ../test-head c2a16accf5ec649f773b2aa4eb24a57dbcc18b12 69240f780aaa05432be4530855dc2c49f256e3e059706742c8eaf83dd691d13b head.json
git worktree add --detach ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632
python3 experiment.py experiment.json ../test-base 0d38db59a52984f8457a50ae11d25ec4778db632 69240f780aaa05432be4530855dc2c49f256e3e059706742c8eaf83dd691d13b base.json
```
