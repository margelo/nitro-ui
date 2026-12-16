# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `88469f71eaf25feba1fbdc3acc65bec053cabfac`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49772542278), run:

```sh
git worktree add --detach ../test-head 88469f71eaf25feba1fbdc3acc65bec053cabfac
python3 experiment.py experiment.json ../test-head 88469f71eaf25feba1fbdc3acc65bec053cabfac eba9a238371641308350b45e18e6faf190881a4420d971c208dd3e45c712f300 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c eba9a238371641308350b45e18e6faf190881a4420d971c208dd3e45c712f300 base.json
```
