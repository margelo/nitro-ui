# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `338b11afbf11fd13b76b649efc91464ab6b20477`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49412025342), run:

```sh
git worktree add --detach ../test-head 338b11afbf11fd13b76b649efc91464ab6b20477
python3 experiment.py experiment.json ../test-head 338b11afbf11fd13b76b649efc91464ab6b20477 c7f966fe0adc990c71ef119012facbeb0804a3fba926ccfe42fc24a2ccb75418 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c c7f966fe0adc990c71ef119012facbeb0804a3fba926ccfe42fc24a2ccb75418 base.json
```
