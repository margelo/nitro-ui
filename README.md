# Reproduce the review experiment

The reviewer ran the same files and commands against base `9a655d46599db7a2c2ad3b699f7dac803cada39d` and head `9af5bde5b17fcac8cfc400058116ba04eb458651`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49267952683), run:

```sh
git worktree add --detach ../test-head 9af5bde5b17fcac8cfc400058116ba04eb458651
python3 experiment.py experiment.json ../test-head 9af5bde5b17fcac8cfc400058116ba04eb458651 b532fcfde2d99bebb8825cdf6c1663249928fb3848740a7e874c05550d515c0c head.json
git worktree add --detach ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d
python3 experiment.py experiment.json ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d b532fcfde2d99bebb8825cdf6c1663249928fb3848740a7e874c05550d515c0c base.json
```
