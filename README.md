# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `245e8eaefb97cc4df744e280e54256e3196c37af`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49505655488), run:

```sh
git worktree add --detach ../test-head 245e8eaefb97cc4df744e280e54256e3196c37af
python3 experiment.py experiment.json ../test-head 245e8eaefb97cc4df744e280e54256e3196c37af e0dff7cfca371d8d82abfdf122a2c1ac145cd38a5b4442d78552e91e5a1f48a1 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c e0dff7cfca371d8d82abfdf122a2c1ac145cd38a5b4442d78552e91e5a1f48a1 base.json
```
