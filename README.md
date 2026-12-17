# Reproduce the review experiment

The reviewer ran the same files and commands against base `a7f296eb09fde0ba88a22e7e4dcff25065f97691` and head `b0c5f19a45e6fd97e62a08b1ec7e7da579ae9103`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50046653757), run:

```sh
git worktree add --detach ../test-head b0c5f19a45e6fd97e62a08b1ec7e7da579ae9103
python3 experiment.py experiment.json ../test-head b0c5f19a45e6fd97e62a08b1ec7e7da579ae9103 f9a1fd7e5a4c50ba06961b336827fb2de146cee30c26569a22c219699b19e11e head.json
git worktree add --detach ../test-base a7f296eb09fde0ba88a22e7e4dcff25065f97691
python3 experiment.py experiment.json ../test-base a7f296eb09fde0ba88a22e7e4dcff25065f97691 f9a1fd7e5a4c50ba06961b336827fb2de146cee30c26569a22c219699b19e11e base.json
```
