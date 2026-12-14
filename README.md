# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `03227b0b379b023444f74137168c9892994df9ff`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49356751475), run:

```sh
git worktree add --detach ../test-head 03227b0b379b023444f74137168c9892994df9ff
python3 experiment.py experiment.json ../test-head 03227b0b379b023444f74137168c9892994df9ff cb3445cd8ba1bb4d12bed3c2ffae12da88ede38483ec30e24e860d9062a14a08 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c cb3445cd8ba1bb4d12bed3c2ffae12da88ede38483ec30e24e860d9062a14a08 base.json
```
