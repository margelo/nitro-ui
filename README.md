# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `a561decd55feae682502417cd6ff25534abd1bfe`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49347114697), run:

```sh
git worktree add --detach ../test-head a561decd55feae682502417cd6ff25534abd1bfe
python3 experiment.py experiment.json ../test-head a561decd55feae682502417cd6ff25534abd1bfe ed4b8198efc6d5acdf093ea847cb4aff10ff314ac128897754a51a4e7aa25b86 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c ed4b8198efc6d5acdf093ea847cb4aff10ff314ac128897754a51a4e7aa25b86 base.json
```
