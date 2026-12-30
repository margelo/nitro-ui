# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `49bde5121c41daf7b6de45297a7ff451169a6160`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52700629344), run:

```sh
git worktree add --detach ../test-head 49bde5121c41daf7b6de45297a7ff451169a6160
python3 experiment.py experiment.json ../test-head 49bde5121c41daf7b6de45297a7ff451169a6160 1e0e2ddaef211ce9b60ce222022e73f7401292be8e61051c63a5a24c83500d34 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 1e0e2ddaef211ce9b60ce222022e73f7401292be8e61051c63a5a24c83500d34 base.json
```
