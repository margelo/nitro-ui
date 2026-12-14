# Reproduce the review experiment

The reviewer ran the same files and commands against base `9a655d46599db7a2c2ad3b699f7dac803cada39d` and head `94c33f0493c05e0c77a2dc7b6cd8909d3bc038fd`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49274992176), run:

```sh
git worktree add --detach ../test-head 94c33f0493c05e0c77a2dc7b6cd8909d3bc038fd
python3 experiment.py experiment.json ../test-head 94c33f0493c05e0c77a2dc7b6cd8909d3bc038fd a2304cda0b0ff95f154aaeb4ff3a4c7404856f0610bcc6e27950e6c23057d647 head.json
git worktree add --detach ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d
python3 experiment.py experiment.json ../test-base 9a655d46599db7a2c2ad3b699f7dac803cada39d a2304cda0b0ff95f154aaeb4ff3a4c7404856f0610bcc6e27950e6c23057d647 base.json
```
