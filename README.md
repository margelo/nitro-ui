# Reproduce the review experiment

The reviewer ran the same files and commands against base `4db5338685e6ff55a34872efd94e3d11b814833e` and head `972cc4e970f8e47309c520333f0ad405e497f902`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/52688608672), run:

```sh
git worktree add --detach ../test-head 972cc4e970f8e47309c520333f0ad405e497f902
python3 experiment.py experiment.json ../test-head 972cc4e970f8e47309c520333f0ad405e497f902 16eec4671b8f4084b788909201738e4f6ebe31b9ccc1582c56a0a198fb535720 head.json
git worktree add --detach ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e
python3 experiment.py experiment.json ../test-base 4db5338685e6ff55a34872efd94e3d11b814833e 16eec4671b8f4084b788909201738e4f6ebe31b9ccc1582c56a0a198fb535720 base.json
```
